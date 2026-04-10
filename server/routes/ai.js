const express = require('express')
const router = express.Router()
const { summarizeTranscript, chatWithContext } = require('../services/claude')
const { pool } = require('../db')
const socket = require('../socket')
const auth = require('../middleware/auth')

router.use(auth)

// POST /api/ai/summarize
router.post('/summarize', async (req, res) => {
  try {
    const { transcript, date, entryId } = req.body
    if (!transcript) return res.status(400).json({ error: 'Transcript is required' })

    const targetDate = date || new Date().toISOString().split('T')[0]

    socket.emit('ai:processing', { date: targetDate, status: 'started' }, `user:${req.user.id}`)

    const result = await summarizeTranscript(transcript, targetDate)
    const suggestionsJson = JSON.stringify(result.scheduleSuggestions || [])

    if (entryId) {
      await pool.query(`
        UPDATE diary_entries
        SET title = $1, summary = $2, schedule_suggestions = $3::jsonb, updated_at = NOW()
        WHERE id = $4 AND user_id = $5
      `, [result.title, result.summary, suggestionsJson, entryId, req.user.id])
    } else {
      await pool.query(`
        INSERT INTO diary_entries (user_id, date, title, raw_transcript, summary, schedule_suggestions)
        VALUES ($1, $2, $3, $4, $5, $6::jsonb)
        ON CONFLICT (user_id, date) DO UPDATE SET
          title                = EXCLUDED.title,
          raw_transcript       = COALESCE(EXCLUDED.raw_transcript, diary_entries.raw_transcript),
          summary              = EXCLUDED.summary,
          schedule_suggestions = EXCLUDED.schedule_suggestions,
          updated_at           = NOW()
      `, [req.user.id, targetDate, result.title, transcript, result.summary, suggestionsJson])
    }

    socket.emit('ai:summary:ready', { date: targetDate, entryId, ...result }, `user:${req.user.id}:date:${targetDate}`)
    socket.emit('ai:summary:ready', { date: targetDate, entryId, ...result }, `user:${req.user.id}`)

    res.json(result)
  } catch (err) {
    console.error('Error summarizing transcript:', err)
    socket.emit('ai:processing', { status: 'error', message: err.message }, `user:${req.user.id}`)
    if (err.message?.includes('API key')) {
      return res.status(401).json({ error: 'Invalid or missing Anthropic API key' })
    }
    res.status(500).json({ error: 'Failed to summarize transcript', message: err.message })
  }
})

// POST /api/ai/chat
router.post('/chat', async (req, res) => {
  try {
    const { messages, date, useStreaming, socketId } = req.body

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' })
    }

    const targetDate = date || new Date().toISOString().split('T')[0]

    const { rows } = await pool.query(
      'SELECT * FROM diary_entries WHERE user_id = $1 AND date = $2',
      [req.user.id, targetDate]
    )
    const entry = rows[0]
    const diaryContext = entry ? {
      date: entry.date, title: entry.title,
      transcript: entry.raw_transcript, summary: entry.summary,
      scheduleSuggestions: entry.schedule_suggestions || []
    } : null

    if (useStreaming) {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no')

      await chatWithContext(messages, diaryContext, (chunk) => {
        res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`)
        if (socketId) {
          require('../socket').getIO().to(socketId).emit('ai:chat:chunk', { text: chunk })
        }
      })

      res.write('data: [DONE]\n\n')
      res.end()
    } else {
      let fullResponse = ''
      await chatWithContext(messages, diaryContext, (chunk) => {
        fullResponse += chunk
        if (socketId) {
          require('../socket').getIO().to(socketId).emit('ai:chat:chunk', { text: chunk })
        }
      })
      if (socketId) {
        require('../socket').getIO().to(socketId).emit('ai:chat:done', { message: fullResponse })
      }
      res.json({ message: fullResponse })
    }
  } catch (err) {
    console.error('Error in AI chat:', err)
    res.status(500).json({ error: 'Failed to process chat request', message: err.message })
  }
})

// GET /api/ai/status
router.get('/status', (req, res) => {
  res.json({ configured: !!process.env.ANTHROPIC_API_KEY, model: 'claude-opus-4-6' })
})

module.exports = router
