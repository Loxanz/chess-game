import { useMemo } from 'react'
import type { Square as Sq } from 'chess.js'
import './ChessBoard.css'

export type PieceColor = 'w' | 'b'
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'

export interface BoardPiece {
  type: PieceType
  color: PieceColor
  square: Sq
}

interface ChessBoardProps {
  pieces: BoardPiece[]
  orientation: PieceColor
  selected: Sq | null
  legalTargets: Sq[]
  lastMove: { from: Sq; to: Sq } | null
  checkedKing: Sq | null
  onSquareClick: (square: Sq) => void
  disabled?: boolean
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const

const UNICODE: Record<PieceType, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
}

function squareColor(file: number, rank: number): 'light' | 'dark' {
  return (file + rank) % 2 === 0 ? 'dark' : 'light'
}

export function ChessBoard({
  pieces,
  orientation,
  selected,
  legalTargets,
  lastMove,
  checkedKing,
  onSquareClick,
  disabled,
}: ChessBoardProps) {
  const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8]
  const files = orientation === 'w' ? [...FILES] : [...FILES].reverse()

  const pieceMap = useMemo(() => {
    const map = new Map<string, BoardPiece>()
    for (const p of pieces) map.set(p.square, p)
    return map
  }, [pieces])

  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets])

  return (
    <div className={`chess-board ${disabled ? 'is-disabled' : ''}`} role="grid" aria-label="Chess board">
      {ranks.map((rank) =>
        files.map((file, fileIdx) => {
          const square = `${file}${rank}` as Sq
          const piece = pieceMap.get(square)
          const color = squareColor(fileIdx, rank)
          const isSelected = selected === square
          const isLegal = legalSet.has(square)
          const isLast =
            lastMove && (lastMove.from === square || lastMove.to === square)
          const isCheck = checkedKing === square
          const showCapture = isLegal && !!piece
          const showDot = isLegal && !piece

          return (
            <button
              key={square}
              type="button"
              className={[
                'square',
                color,
                isSelected && 'selected',
                isLast && 'last-move',
                isCheck && 'in-check',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => !disabled && onSquareClick(square)}
              aria-label={
                piece
                  ? `${piece.color === 'w' ? 'White' : 'Black'} ${piece.type} on ${square}`
                  : square
              }
              disabled={disabled}
            >
              {rank === ranks[ranks.length - 1] && (
                <span className="coord file">{file}</span>
              )}
              {fileIdx === 0 && <span className="coord rank">{rank}</span>}
              {piece && (
                <span
                  className={`piece ${piece.color === 'w' ? 'white' : 'black'}`}
                  data-piece={`${piece.color}${piece.type}`}
                >
                  {UNICODE[piece.type]}
                </span>
              )}
              {showDot && <span className="hint-dot" />}
              {showCapture && <span className="hint-capture" />}
            </button>
          )
        }),
      )}
    </div>
  )
}
