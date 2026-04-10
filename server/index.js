require('dotenv').config()
const express = require('express')
const http = require('http')
const cors = require('cors')
const path = require('path')
const fs = require('fs')
const { initSchema } = require('./db')

const app = express()
const server = http.createServer(app)
const PORT = process.env.PORT || 3002

// ── Socket.io ───────────────────────────────────────────────────────────────
const socketManager = require('./socket')
socketManager.init(server)

// ── Directories ─────────────────────────────────────────────────────────────
const uploadsDir = path.join(__dirname, 'uploads')
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173','http://localhost:5174', 'http://127.0.0.1:5174'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ extended: true, limit: '50mb' }))
app.use('/uploads', express.static(uploadsDir))

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'))
app.use('/api/diary',    require('./routes/diary'))
app.use('/api/audio',    require('./routes/audio'))
app.use('/api/calendar', require('./routes/calendar'))
app.use('/api/ai',       require('./routes/ai'))

app.get('/api/health', (req, res) => {
  const io = require('./socket').getIO()
  res.json({ status: 'ok', timestamp: new Date().toISOString(), connectedClients: io.engine.clientsCount, uptime: process.uptime() })
})

// ── Error handlers ───────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err)
  res.status(500).json({ error: 'Internal server error', message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong' })
})
app.use((req, res) => res.status(404).json({ error: 'Route not found' }))

// ── Start ────────────────────────────────────────────────────────────────────
initSchema().then(() => {
  server.listen(PORT, () => {
    console.log(`✅ Notetaker Buddy server  →  http://localhost:${PORT}`)
    console.log(`🔌 Socket.io ready`)
    console.log(`🤖 Anthropic API Key : ${process.env.ANTHROPIC_API_KEY ? '✓ configured' : '✗ NOT SET'}`)
    console.log(`📅 Google Calendar   : ${process.env.GOOGLE_CLIENT_ID  ? '✓ configured' : '✗ NOT SET'}`)
    console.log(`🗄️  PostgreSQL        : ${process.env.DATABASE_URL      ? '✓ configured' : '✗ NOT SET'}`)
    console.log(`🌍 Environment       : ${process.env.NODE_ENV || 'development'}`)
  })
}).catch(err => {
  console.error('Failed to initialise database schema:', err)
  process.exit(1)
})

module.exports = { app, server }
