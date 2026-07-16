import { Chess, type Move, type Square } from 'chess.js'

export type Difficulty = 'easy' | 'mid' | 'hard' | 'grandmaster'

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
}

const PAWN_TABLE = [
  0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
]

const KNIGHT_TABLE = [
  -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
]

const BISHOP_TABLE = [
  -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
]

const ROOK_TABLE = [
  0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
]

const QUEEN_TABLE = [
  -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20,
]

const KING_MID_TABLE = [
  -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
]

const TABLES: Record<string, number[]> = {
  p: PAWN_TABLE,
  n: KNIGHT_TABLE,
  b: BISHOP_TABLE,
  r: ROOK_TABLE,
  q: QUEEN_TABLE,
  k: KING_MID_TABLE,
}

/**
 * Distinct skill profiles:
 * - easy: frequent blunders, shallow look-ahead
 * - mid: decent tactics, occasional mistakes
 * - hard: deep search, rare slips
 * - grandmaster: deepest search + capture quiescence, always best move
 */
type DiffConfig = {
  depth: number
  /** Chance to play a fully random legal move */
  blunderChance: number
  /** Chance to pick a clearly weaker (not best) scored move */
  mistakeChance: number
  /** How far down the move list mistakes can go (1 = 2nd best only) */
  mistakeSpread: number
  maxNodes: number
  useQuiescence: boolean
  /** Max extra ply for capture-only search at leaves */
  quietDepth: number
  evalQuality: 'basic' | 'full'
}

const DIFFICULTY_CONFIG: Record<Difficulty, DiffConfig> = {
  easy: {
    depth: 1,
    blunderChance: 0.45,
    mistakeChance: 0.55,
    mistakeSpread: 6,
    maxNodes: 800,
    useQuiescence: false,
    quietDepth: 0,
    evalQuality: 'basic',
  },
  mid: {
    depth: 2,
    blunderChance: 0.06,
    mistakeChance: 0.28,
    mistakeSpread: 3,
    maxNodes: 4000,
    useQuiescence: false,
    quietDepth: 0,
    evalQuality: 'full',
  },
  hard: {
    depth: 2,
    blunderChance: 0,
    mistakeChance: 0.07,
    mistakeSpread: 1,
    maxNodes: 10000,
    useQuiescence: true,
    quietDepth: 2,
    evalQuality: 'full',
  },
  grandmaster: {
    depth: 3,
    blunderChance: 0,
    mistakeChance: 0,
    mistakeSpread: 0,
    maxNodes: 20000,
    useQuiescence: true,
    quietDepth: 3,
    evalQuality: 'full',
  },
}

function squareIndex(square: Square, color: 'w' | 'b'): number {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const idx = rank * 8 + file
  return color === 'w' ? idx : 63 - idx
}

function evaluate(game: Chess, quality: 'basic' | 'full'): number {
  if (game.isCheckmate()) return game.turn() === 'w' ? -100000 : 100000
  if (game.isDraw()) return 0

  let score = 0
  let whiteBishops = 0
  let blackBishops = 0
  const board = game.board()

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece) continue
      const value = PIECE_VALUES[piece.type]
      const sq = (String.fromCharCode(97 + c) + (8 - r)) as Square
      const pst = TABLES[piece.type]?.[squareIndex(sq, piece.color)] ?? 0
      const total = value + pst
      score += piece.color === 'w' ? total : -total
      if (piece.type === 'b') {
        if (piece.color === 'w') whiteBishops++
        else blackBishops++
      }
    }
  }

  if (quality === 'full') {
    if (whiteBishops >= 2) score += 40
    if (blackBishops >= 2) score -= 40
    if (game.isCheck()) {
      score += game.turn() === 'w' ? -35 : 35
    }
  }

  return score
}

function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const aCap = a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 0
    const bCap = b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 0
    const aCheck = a.san.includes('+') || a.san.includes('#') ? 50 : 0
    const bCheck = b.san.includes('+') || b.san.includes('#') ? 50 : 0
    const aPromo = a.promotion ? 900 : 0
    const bPromo = b.promotion ? 900 : 0
    return bCap + bCheck + bPromo - (aCap + aCheck + aPromo)
  })
}

function quiescence(
  game: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  nodes: { count: number; limit: number },
  quality: 'basic' | 'full',
  quietLeft: number,
): number {
  nodes.count++
  const standPat = evaluate(game, quality)
  if (nodes.count > nodes.limit || quietLeft <= 0) return standPat

  if (maximizing) {
    if (standPat >= beta) return beta
    if (standPat > alpha) alpha = standPat
  } else {
    if (standPat <= alpha) return alpha
    if (standPat < beta) beta = standPat
  }

  const captures = orderMoves(
    game.moves({ verbose: true }).filter((m) => m.captured || m.promotion),
  )

  for (const move of captures) {
    game.move(move)
    const score = quiescence(game, alpha, beta, !maximizing, nodes, quality, quietLeft - 1)
    game.undo()

    if (maximizing) {
      if (score >= beta) return beta
      if (score > alpha) alpha = score
    } else {
      if (score <= alpha) return alpha
      if (score < beta) beta = score
    }
  }

  return maximizing ? alpha : beta
}

function minimax(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  nodes: { count: number; limit: number },
  useQuiescence: boolean,
  quietDepth: number,
  quality: 'basic' | 'full',
): number {
  nodes.count++
  if (nodes.count > nodes.limit || game.isGameOver()) {
    return evaluate(game, quality)
  }

  if (depth === 0) {
    if (useQuiescence) {
      return quiescence(game, alpha, beta, maximizing, nodes, quality, quietDepth)
    }
    return evaluate(game, quality)
  }

  const moves = orderMoves(game.moves({ verbose: true }))

  if (maximizing) {
    let maxEval = -Infinity
    for (const move of moves) {
      game.move(move)
      const ev = minimax(
        game,
        depth - 1,
        alpha,
        beta,
        false,
        nodes,
        useQuiescence,
        quietDepth,
        quality,
      )
      game.undo()
      maxEval = Math.max(maxEval, ev)
      alpha = Math.max(alpha, ev)
      if (beta <= alpha) break
    }
    return maxEval
  }

  let minEval = Infinity
  for (const move of moves) {
    game.move(move)
    const ev = minimax(
      game,
      depth - 1,
      alpha,
      beta,
      true,
      nodes,
      useQuiescence,
      quietDepth,
      quality,
    )
    game.undo()
    minEval = Math.min(minEval, ev)
    beta = Math.min(beta, ev)
    if (beta <= alpha) break
  }
  return minEval
}

function pickWithMistakes(
  scored: { move: Move; score: number }[],
  maximizing: boolean,
  mistakeChance: number,
  mistakeSpread: number,
): Move {
  scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score))
  if (scored.length === 1 || mistakeChance <= 0 || Math.random() >= mistakeChance) {
    return scored[0].move
  }

  const spread = Math.min(mistakeSpread, scored.length - 1)
  // Bias toward worse moves within the allowed spread
  const idx = 1 + Math.floor(Math.random() * spread)
  return scored[idx].move
}

export type AiMoveResult = {
  from: Square
  to: Square
  promotion?: string
} | null

/** Pure sync search — safe to call from a worker. */
export function findBestMove(fen: string, difficulty: Difficulty): AiMoveResult {
  const config = DIFFICULTY_CONFIG[difficulty]
  const game = new Chess(fen)
  const moves = game.moves({ verbose: true })
  if (moves.length === 0) return null

  // Easy (and rare mid) full blunders: ignore evaluation entirely
  if (Math.random() < config.blunderChance) {
    const m = moves[Math.floor(Math.random() * moves.length)]
    return { from: m.from, to: m.to, promotion: m.promotion }
  }

  const maximizing = game.turn() === 'w'
  const scored: { move: Move; score: number }[] = []
  const nodes = { count: 0, limit: config.maxNodes }

  for (const move of orderMoves(moves)) {
    game.move(move)
    const score = minimax(
      game,
      config.depth - 1,
      -Infinity,
      Infinity,
      !maximizing,
      nodes,
      config.useQuiescence,
      config.quietDepth,
      config.evalQuality,
    )
    game.undo()
    scored.push({ move, score })
    if (nodes.count > nodes.limit) break
  }

  const chosen = pickWithMistakes(
    scored,
    maximizing,
    config.mistakeChance,
    config.mistakeSpread,
  )

  return { from: chosen.from, to: chosen.to, promotion: chosen.promotion }
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  mid: 'Medium',
  hard: 'Hard',
  grandmaster: 'Grandmaster',
}

export const DIFFICULTY_DESCRIPTIONS: Record<Difficulty, string> = {
  easy: 'Casual play — blunders often',
  mid: 'Club player — solid with mistakes',
  hard: 'Strong tactics — rarely slips',
  grandmaster: 'Deep search — always best move',
}
