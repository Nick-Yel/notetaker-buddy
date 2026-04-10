const { Server } = require('socket.io')
const jwt = require('jsonwebtoken')

let io = null

function init(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST'],
      credentials: true
    },
    transports: ['websocket', 'polling']
  })

  // Authenticate every socket connection via JWT
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    if (!token) return next(new Error('Authentication required'))
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET)
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket) => {
    const userId = socket.user.id
    console.log(`[socket] connected  id=${socket.id} user=${userId}`)

    // Auto-join a personal user room so we can target this user
    socket.join(`user:${userId}`)

    socket.on('disconnect', (reason) => {
      console.log(`[socket] disconnected id=${socket.id} reason=${reason}`)
    })

    // Join a date-specific room for targeted diary/AI events
    socket.on('join:date', (date) => {
      socket.join(`user:${userId}:date:${date}`)
    })
    socket.on('leave:date', (date) => {
      socket.leave(`user:${userId}:date:${date}`)
    })
  })

  return io
}

function getIO() {
  if (!io) throw new Error('Socket.io not initialised — call init(httpServer) first')
  return io
}

/**
 * Emit an event to a room (or broadcast globally if no room given).
 * Use user-scoped rooms like `user:${userId}` or `user:${userId}:date:${date}`.
 */
function emit(event, data, room) {
  if (!io) return
  if (room) {
    io.to(room).emit(event, data)
  } else {
    io.emit(event, data)
  }
}

module.exports = { init, getIO, emit }
