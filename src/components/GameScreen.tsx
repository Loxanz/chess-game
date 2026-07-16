import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import { ChessBoard, type BoardPiece } from './ChessBoard'
import { requestAiMove } from '../engine/aiClient'
import type { Difficulty } from '../engine/ai'
import './GameScreen.css'

export type GameMode = 'computer' | 'online'

interface GameScreenProps {
  mode: GameMode
  playerColor: 'w' | 'b'
  difficulty?: Difficulty
  roomCode?: string
  initialFen?: string
  onBack: () => void
  onMoveOnline?: (move: Move, fen: string, turn: 'w' | 'b') => void
  remoteMove?: (Move & { _id?: number }) | null
  onlineStatus?: string
  onResignOnline?: () => void
  onOfferDraw?: () => void
  drawPending?: boolean
  onDrawResponse?: (accepted: boolean) => void
  remoteGameOver?: { reason: string; winner: 'w' | 'b' | null } | null
}

function boardPieces(game: Chess): BoardPiece[] {
  const pieces: BoardPiece[] = []
  const board = game.board()
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      pieces.push({
        type: p.type,
        color: p.color,
        square: (String.fromCharCode(97 + c) + (8 - r)) as Square,
      })
    }
  }
  return pieces
}

function statusText(
  game: Chess,
  mode: GameMode,
  playerColor: 'w' | 'b',
  thinking: boolean,
  onlineStatus?: string,
): string {
  if (onlineStatus === 'waiting') return 'Waiting for opponent…'
  if (onlineStatus === 'disconnected') return 'Opponent disconnected'
  if (game.isCheckmate()) {
    const winner = game.turn() === 'w' ? 'Black' : 'White'
    return `Checkmate — ${winner} wins`
  }
  if (game.isStalemate()) return 'Stalemate — draw'
  if (game.isThreefoldRepetition()) return 'Draw by repetition'
  if (game.isInsufficientMaterial()) return 'Draw — insufficient material'
  if (game.isDraw()) return 'Draw'
  if (thinking) return 'Computer is thinking…'
  if (game.isCheck()) {
    return game.turn() === playerColor ? 'You are in check' : 'Check'
  }
  if (mode === 'online') {
    return game.turn() === playerColor ? 'Your turn' : "Opponent's turn"
  }
  return game.turn() === playerColor ? 'Your turn' : "Computer's turn"
}

const PROMO_GLYPHS = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
} as const

export function GameScreen({
  mode,
  playerColor,
  difficulty = 'mid',
  roomCode,
  initialFen,
  onBack,
  onMoveOnline,
  remoteMove,
  onlineStatus,
  onResignOnline,
  onOfferDraw,
  drawPending,
  onDrawResponse,
  remoteGameOver,
}: GameScreenProps) {
  const [fen, setFen] = useState(
    () => initialFen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  )
  const [selected, setSelected] = useState<Square | null>(null)
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null)
  const [thinking, setThinking] = useState(false)
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [localOver, setLocalOver] = useState<string | null>(null)
  const gameRef = useRef(new Chess(initialFen))
  const fenRef = useRef(fen)
  fenRef.current = fen

  const game = useMemo(() => new Chess(fen), [fen])

  const pieces = useMemo(() => boardPieces(game), [game])

  const legalTargets = useMemo(() => {
    if (!selected) return [] as Square[]
    return game
      .moves({ square: selected, verbose: true })
      .map((m) => m.to)
  }, [game, selected])

  const checkedKing = useMemo(() => {
    if (!game.isCheck()) return null
    const king = pieces.find((p) => p.type === 'k' && p.color === game.turn())
    return king?.square ?? null
  }, [game, pieces])

  const isPlayerTurn =
    !game.isGameOver() &&
    !localOver &&
    !remoteGameOver &&
    onlineStatus !== 'waiting' &&
    onlineStatus !== 'disconnected' &&
    game.turn() === playerColor

  const applyMove = useCallback(
    (move: { from: Square; to: Square; promotion?: string }, fromRemote = false) => {
      const result = gameRef.current.move(move)
      if (!result) return false

      const nextFen = gameRef.current.fen()
      fenRef.current = nextFen
      setFen(nextFen)
      setLastMove({ from: result.from, to: result.to })
      setSelected(null)
      setHistory((h) => [...h, result.san])
      setPromotion(null)

      if (mode === 'online' && !fromRemote && onMoveOnline) {
        onMoveOnline(result, nextFen, gameRef.current.turn())
      }
      return true
    },
    [mode, onMoveOnline],
  )

  // Computer move — worker + cancel-safe (fixes StrictMode freeze / UI lag)
  useEffect(() => {
    if (mode !== 'computer') return
    if (localOver) return
    const live = new Chess(fen)
    if (live.isGameOver() || live.turn() === playerColor) {
      setThinking(false)
      return
    }

    const signal = { cancelled: false }
    setThinking(true)

    requestAiMove(fen, difficulty, signal).then((move) => {
      if (signal.cancelled) return
      setThinking(false)
      if (!move) return
      applyMove({ from: move.from, to: move.to, promotion: move.promotion })
    })

    return () => {
      signal.cancelled = true
    }
  }, [mode, fen, playerColor, difficulty, applyMove, localOver])

  // Remote move
  const lastRemoteId = useRef<number | null>(null)
  useEffect(() => {
    if (!remoteMove) return
    if (remoteMove._id != null && remoteMove._id === lastRemoteId.current) return
    if (remoteMove._id != null) lastRemoteId.current = remoteMove._id
    applyMove(
      { from: remoteMove.from, to: remoteMove.to, promotion: remoteMove.promotion },
      true,
    )
  }, [remoteMove, applyMove])

  const needsPromotion = (from: Square, to: Square) => {
    const piece = game.get(from)
    if (!piece || piece.type !== 'p') return false
    const rank = to[1]
    return (piece.color === 'w' && rank === '8') || (piece.color === 'b' && rank === '1')
  }

  const onSquareClick = (square: Square) => {
    if (!isPlayerTurn || thinking || promotion) return

    if (selected) {
      if (selected === square) {
        setSelected(null)
        return
      }

      const legal = game.moves({ square: selected, verbose: true })
      const match = legal.find((m) => m.to === square)
      if (match) {
        if (needsPromotion(selected, square)) {
          setPromotion({ from: selected, to: square })
          return
        }
        applyMove({ from: selected, to: square })
        return
      }
    }

    const piece = game.get(square)
    if (piece && piece.color === playerColor) {
      setSelected(square)
    } else {
      setSelected(null)
    }
  }

  const choosePromotion = (piece: 'q' | 'r' | 'b' | 'n') => {
    if (!promotion) return
    applyMove({ from: promotion.from, to: promotion.to, promotion: piece })
  }

  const undo = () => {
    if (mode !== 'computer' || thinking) return
    const u1 = gameRef.current.undo()
    if (!u1) return
    let undone = 1
    if (gameRef.current.turn() !== playerColor) {
      const u2 = gameRef.current.undo()
      if (u2) undone = 2
    }
    const nextFen = gameRef.current.fen()
    fenRef.current = nextFen
    setFen(nextFen)
    setHistory((h) => h.slice(0, -undone))
    setSelected(null)
    setLastMove(null)
    setLocalOver(null)
    setThinking(false)
  }

  const resign = () => {
    if (mode === 'online') {
      onResignOnline?.()
      return
    }
    setLocalOver(playerColor === 'w' ? 'You resigned — Black wins' : 'You resigned — White wins')
  }

  const overMessage =
    remoteGameOver
      ? remoteGameOver.reason === 'draw'
        ? 'Draw agreed'
        : remoteGameOver.reason === 'resign'
          ? remoteGameOver.winner === playerColor
            ? 'Opponent resigned — you win!'
            : 'You resigned'
          : 'Game over'
      : localOver
        ? localOver
        : game.isGameOver()
          ? statusText(game, mode, playerColor, false)
          : null

  return (
    <div className="game-screen">
      <header className="game-header">
        <button type="button" className="btn ghost" onClick={onBack}>
          ← Menu
        </button>
        <div className="game-meta">
          <h1 className="game-title">
            {mode === 'computer' ? 'vs Computer' : 'Online Match'}
          </h1>
          {roomCode && <span className="room-badge">Room {roomCode}</span>}
        </div>
        <p className="status-line" aria-live="polite">
          {overMessage ?? statusText(game, mode, playerColor, thinking, onlineStatus)}
        </p>
      </header>

      <div className="game-layout">
        <aside className="side-panel captured left">
          <p className="side-label">{playerColor === 'w' ? 'Black' : 'White'}</p>
        </aside>

        <div className="board-wrap">
          {mode === 'online' && onlineStatus === 'waiting' && roomCode && (
            <div className="waiting-banner">
              <p className="waiting-label">Share this room code</p>
              <p className="waiting-code">{roomCode}</p>
              <button
                type="button"
                className="btn secondary"
                onClick={() => navigator.clipboard?.writeText(roomCode)}
              >
                Copy code
              </button>
              <p className="waiting-hint">Game starts when your opponent joins</p>
            </div>
          )}

          <ChessBoard
            pieces={pieces}
            orientation={playerColor}
            selected={selected}
            legalTargets={isPlayerTurn ? legalTargets : []}
            lastMove={lastMove}
            checkedKing={checkedKing}
            onSquareClick={onSquareClick}
            disabled={!!overMessage || !isPlayerTurn || onlineStatus === 'waiting'}
          />

          {promotion && (
            <div className="promo-overlay">
              <div className="promo-panel">
                <p>Promote pawn</p>
                <div className="promo-choices">
                  {(['q', 'r', 'b', 'n'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`promo-piece ${playerColor === 'w' ? 'white' : 'black'}`}
                      onClick={() => choosePromotion(p)}
                    >
                      {PROMO_GLYPHS[p]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {drawPending && (
            <div className="promo-overlay">
              <div className="promo-panel">
                <p>Opponent offers a draw</p>
                <div className="draw-actions">
                  <button type="button" className="btn primary" onClick={() => onDrawResponse?.(true)}>
                    Accept
                  </button>
                  <button type="button" className="btn ghost" onClick={() => onDrawResponse?.(false)}>
                    Decline
                  </button>
                </div>
              </div>
            </div>
          )}

          {overMessage && (
            <div className="promo-overlay game-over-overlay">
              <div className="game-over-banner">
                <p>{overMessage}</p>
                <button type="button" className="btn primary" onClick={onBack}>
                  Back to menu
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="side-panel moves">
          <p className="side-label">Moves</p>
          <ol className="move-list">
            {Array.from({ length: Math.ceil(history.length / 2) }, (_, i) => (
              <li key={i}>
                <span className="move-num">{i + 1}.</span>
                <span>{history[i * 2]}</span>
                {history[i * 2 + 1] && <span>{history[i * 2 + 1]}</span>}
              </li>
            ))}
          </ol>
        </aside>
      </div>

      <footer className="game-actions">
        {mode === 'computer' && (
          <button type="button" className="btn ghost" onClick={undo} disabled={thinking || history.length === 0}>
            Undo
          </button>
        )}
        {mode === 'online' && !overMessage && (
          <button type="button" className="btn ghost" onClick={onOfferDraw}>
            Offer draw
          </button>
        )}
        {!overMessage && (
          <button type="button" className="btn danger" onClick={resign}>
            Resign
          </button>
        )}
      </footer>
    </div>
  )
}
