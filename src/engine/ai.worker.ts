import { findBestMove, type Difficulty } from './ai'

type AiRequest = {
  id: number
  fen: string
  difficulty: Difficulty
}

type AiResponse = {
  id: number
  move: ReturnType<typeof findBestMove>
}

self.onmessage = (event: MessageEvent<AiRequest>) => {
  const { id, fen, difficulty } = event.data
  const move = findBestMove(fen, difficulty)
  const response: AiResponse = { id, move }
  self.postMessage(response)
}
