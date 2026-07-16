import type { AiMoveResult, Difficulty } from './ai'

export type { AiMoveResult }

type AiRequest = {
  id: number
  fen: string
  difficulty: Difficulty
}

type AiResponse = {
  id: number
  move: AiMoveResult
}

let worker: Worker | null = null
let nextId = 1

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' })
  }
  return worker
}

/**
 * Runs AI search on a Web Worker and returns as soon as the move is ready.
 */
export function requestAiMove(
  fen: string,
  difficulty: Difficulty,
  signal?: { cancelled: boolean },
): Promise<AiMoveResult> {
  const id = nextId++
  const w = getWorker()

  return new Promise<AiMoveResult>((resolve) => {
    const onMessage = (event: MessageEvent<AiResponse>) => {
      if (event.data.id !== id) return
      w.removeEventListener('message', onMessage)
      if (signal?.cancelled) {
        resolve(null)
        return
      }
      resolve(event.data.move)
    }
    w.addEventListener('message', onMessage)

    const payload: AiRequest = { id, fen, difficulty }
    w.postMessage(payload)
  })
}
