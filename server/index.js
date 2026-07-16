import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3001

const app = express()
app.use(cors())

const httpServer = createServer(app)
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
})

/** @type {Map<string, { hostId: string, guestId: string | null, fen: string, turn: 'w' | 'b', hostColor: 'w' | 'b', status: string }>} */
const rooms = new Map()

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return code
}

io.on('connection', (socket) => {
  socket.on('create-room', ({ color }, ack) => {
    let code = makeRoomCode()
    while (rooms.has(code)) code = makeRoomCode()

    const hostColor = color === 'b' ? 'b' : 'w'
    rooms.set(code, {
      hostId: socket.id,
      guestId: null,
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      turn: 'w',
      hostColor,
      status: 'waiting',
    })

    socket.join(code)
    ack?.({ ok: true, code, color: hostColor })
  })

  socket.on('join-room', ({ code }, ack) => {
    const room = rooms.get(code?.toUpperCase?.() ?? '')
    if (!room) {
      ack?.({ ok: false, error: 'Room not found' })
      return
    }
    if (room.guestId) {
      ack?.({ ok: false, error: 'Room is full' })
      return
    }

    room.guestId = socket.id
    room.status = 'playing'
    socket.join(code.toUpperCase())

    const guestColor = room.hostColor === 'w' ? 'b' : 'w'
    ack?.({ ok: true, code: code.toUpperCase(), color: guestColor, fen: room.fen })

    io.to(room.hostId).emit('opponent-joined', { fen: room.fen })
    io.to(code.toUpperCase()).emit('game-start', {
      fen: room.fen,
      hostColor: room.hostColor,
    })
  })

  socket.on('make-move', ({ code, move, fen, turn }) => {
    const room = rooms.get(code)
    if (!room) return
    if (socket.id !== room.hostId && socket.id !== room.guestId) return

    room.fen = fen
    room.turn = turn
    socket.to(code).emit('opponent-move', { move, fen, turn })
  })

  socket.on('resign', ({ code }) => {
    const room = rooms.get(code)
    if (!room) return
    const winner =
      socket.id === room.hostId
        ? room.hostColor === 'w'
          ? 'b'
          : 'w'
        : room.hostColor
    io.to(code).emit('game-over', { reason: 'resign', winner })
    rooms.delete(code)
  })

  socket.on('offer-draw', ({ code }) => {
    socket.to(code).emit('draw-offered')
  })

  socket.on('draw-response', ({ code, accepted }) => {
    if (accepted) {
      io.to(code).emit('game-over', { reason: 'draw', winner: null })
      rooms.delete(code)
    } else {
      socket.to(code).emit('draw-declined')
    }
  })

  socket.on('disconnect', () => {
    for (const [code, room] of rooms.entries()) {
      if (room.hostId === socket.id || room.guestId === socket.id) {
        socket.to(code).emit('opponent-left')
        rooms.delete(code)
        break
      }
    }
  })
})

const distPath = join(__dirname, '..', 'dist')
app.use(express.static(distPath))
app.get('/{*splat}', (_req, res) => {
  res.sendFile(join(distPath, 'index.html'), (err) => {
    if (err) res.status(200).send('Chess server running. Start the client with npm run dev.')
  })
})

httpServer.listen(PORT, () => {
  console.log(`Chess server listening on http://localhost:${PORT}`)
})
