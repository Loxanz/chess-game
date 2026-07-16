import { useCallback, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { Move } from 'chess.js'
import { Menu, type MenuView } from './components/Menu'
import { GameScreen } from './components/GameScreen'
import type { Difficulty } from './engine/ai'
import './App.css'

type Screen =
  | { kind: 'menu' }
  | { kind: 'computer'; color: 'w' | 'b'; difficulty: Difficulty }
  | {
      kind: 'online'
      color: 'w' | 'b'
      code: string
      status: 'waiting' | 'playing' | 'disconnected'
    }

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001'

export default function App() {
  const [menuView, setMenuView] = useState<MenuView>('home')
  const [difficulty, setDifficulty] = useState<Difficulty>('mid')
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w')
  const [roomInput, setRoomInput] = useState('')
  const [onlineError, setOnlineError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [screen, setScreen] = useState<Screen>({ kind: 'menu' })
  const [remoteMove, setRemoteMove] = useState<(Move & { _id: number }) | null>(null)
  const remoteId = useRef(0)
  const [drawPending, setDrawPending] = useState(false)
  const [remoteGameOver, setRemoteGameOver] = useState<{
    reason: string
    winner: 'w' | 'b' | null
  } | null>(null)

  const socketRef = useRef<Socket | null>(null)

  const disconnectSocket = useCallback(() => {
    socketRef.current?.removeAllListeners()
    socketRef.current?.disconnect()
    socketRef.current = null
  }, [])

  const goMenu = useCallback(() => {
    disconnectSocket()
    setRemoteMove(null)
    setDrawPending(false)
    setRemoteGameOver(null)
    setOnlineError(null)
    setConnecting(false)
    setScreen({ kind: 'menu' })
    setMenuView('home')
  }, [disconnectSocket])

  const bindOnlineHandlers = useCallback((socket: Socket) => {
      socket.on('opponent-joined', () => {
        setScreen((s) =>
          s.kind === 'online' ? { ...s, status: 'playing' } : s,
        )
      })

      socket.on('game-start', () => {
        setScreen((s) =>
          s.kind === 'online' ? { ...s, status: 'playing' } : s,
        )
      })

      socket.on('opponent-move', ({ move }) => {
        remoteId.current += 1
        setRemoteMove({
          ...move,
          _id: remoteId.current,
        })
      })

      socket.on('opponent-left', () => {
        setScreen((s) =>
          s.kind === 'online' ? { ...s, status: 'disconnected' } : s,
        )
      })

      socket.on('draw-offered', () => setDrawPending(true))
      socket.on('draw-declined', () => setDrawPending(false))
      socket.on('game-over', (payload) => {
        setDrawPending(false)
        setRemoteGameOver(payload)
      })

      socket.on('connect_error', () => {
        setOnlineError('Could not reach server. Run npm run server.')
        setConnecting(false)
        setScreen({ kind: 'menu' })
        setMenuView('online')
      })
    }, [])

  const ensureSocket = useCallback(() => {
    if (socketRef.current?.connected) return socketRef.current
    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] })
    socketRef.current = socket
    return socket
  }, [])

  const createRoom = () => {
    setOnlineError(null)
    setConnecting(true)
    const socket = ensureSocket()

    const tryCreate = () => {
      socket.emit('create-room', { color: playerColor }, (res: {
        ok: boolean
        code?: string
        color?: 'w' | 'b'
        error?: string
      }) => {
        setConnecting(false)
        if (!res?.ok || !res.code || !res.color) {
          setOnlineError(res?.error || 'Failed to create room')
          return
        }
        bindOnlineHandlers(socket)
        setScreen({
          kind: 'online',
          color: res.color,
          code: res.code,
          status: 'waiting',
        })
      })
    }

    if (socket.connected) tryCreate()
    else socket.once('connect', tryCreate)
  }

  const joinRoom = () => {
    setOnlineError(null)
    setConnecting(true)
    const socket = ensureSocket()
    const code = roomInput.trim().toUpperCase()

    const tryJoin = () => {
      socket.emit('join-room', { code }, (res: {
        ok: boolean
        code?: string
        color?: 'w' | 'b'
        error?: string
      }) => {
        setConnecting(false)
        if (!res?.ok || !res.code || !res.color) {
          setOnlineError(res?.error || 'Failed to join room')
          return
        }
        bindOnlineHandlers(socket)
        setScreen({
          kind: 'online',
          color: res.color,
          code: res.code,
          status: 'playing',
        })
      })
    }

    if (socket.connected) tryJoin()
    else socket.once('connect', tryJoin)
  }

  const onMoveOnline = (move: Move, fen: string, turn: 'w' | 'b') => {
    if (screen.kind !== 'online') return
    socketRef.current?.emit('make-move', {
      code: screen.code,
      move,
      fen,
      turn,
    })
  }

  useEffect(() => () => disconnectSocket(), [disconnectSocket])

  return (
    <div className="app-shell">
      <div className="atmosphere" aria-hidden />
      <main className="app-main">
        {screen.kind === 'menu' && (
          <Menu
            view={menuView}
            difficulty={difficulty}
            playerColor={playerColor}
            roomInput={roomInput}
            onlineError={onlineError}
            connecting={connecting}
            onViewChange={setMenuView}
            onDifficulty={setDifficulty}
            onColor={setPlayerColor}
            onRoomInput={setRoomInput}
            onStartComputer={() =>
              setScreen({
                kind: 'computer',
                color: playerColor,
                difficulty,
              })
            }
            onCreateRoom={createRoom}
            onJoinRoom={joinRoom}
          />
        )}

        {screen.kind === 'computer' && (
          <GameScreen
            mode="computer"
            playerColor={screen.color}
            difficulty={screen.difficulty}
            onBack={goMenu}
          />
        )}

        {screen.kind === 'online' && (
          <GameScreen
            mode="online"
            playerColor={screen.color}
            roomCode={screen.code}
            onlineStatus={screen.status}
            remoteMove={remoteMove}
            onMoveOnline={onMoveOnline}
            onBack={goMenu}
            onResignOnline={() =>
              socketRef.current?.emit('resign', { code: screen.code })
            }
            onOfferDraw={() =>
              socketRef.current?.emit('offer-draw', { code: screen.code })
            }
            drawPending={drawPending}
            onDrawResponse={(accepted) => {
              setDrawPending(false)
              socketRef.current?.emit('draw-response', {
                code: screen.code,
                accepted,
              })
            }}
            remoteGameOver={remoteGameOver}
          />
        )}
      </main>
    </div>
  )
}
