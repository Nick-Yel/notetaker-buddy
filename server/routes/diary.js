const express = require('express')
const router = express.Router()
const { pool } = require('../db')
const auth = require('../middleware/auth')
const socket = require('../socket')

router.use(auth)

// GET /api/diary
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT id, date, title, summary, created_at, updated_at
      FROM diary_entries
      WHERE user_id = $1
      ORDER BY date DESC
      LIMIT 100
    `, [req.user.id])
    res.json({ entries: rows })
  } catch (err) {
    console.error('Error fetching diary entries:', err)
    res.status(500).json({ error: 'Failed to fetch diary entries' })
  }
})

// GET /api/diary/:date
router.get('/:date', async (req, res) => {
  try {
    const { date } = req.params
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD' })
    }

    const { rows } = await pool.query(`
      SELECT e.*,
             COALESCE(
               json_agg(json_build_object(
                 'id', r.id, 'filename', r.filename,
                 'duration', r.duration, 'created_at', r.created_at
               )) FILTER (WHERE r.id IS NOT NULL),
               '[]'
             ) AS recordings
      FROM diary_entries e
      LEFT JOIN audio_recordings r ON r.entry_id = e.id
      WHERE e.user_id = $1 AND e.date = $2
      GROUP BY e.id
    `, [req.user.id, date])

    if (!rows.length) return res.status(404).json({ error: 'No entry found for this date', date })
    res.json({ entry: rows[0] })
  } catch (err) {
    console.error('Error fetching diary entry:', err)
    res.status(500).json({ error: 'Failed to fetch diary entry' })
  }
})

// POST /api/diary  (upsert by date)
router.post('/', async (req, res) => {
  try {
    const { date, title, raw_transcript, summary, schedule_suggestions } = req.body
    if (!date) return res.status(400).json({ error: 'Date is required' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD' })

    const suggestions = JSON.stringify(schedule_suggestions || [])

    const { rows } = await pool.query(`
      INSERT INTO diary_entries (user_id, date, title, raw_transcript, summary, schedule_suggestions)
      VALUES ($1, $2, $3, $4, $5, $6::jsonb)
      ON CONFLICT (user_id, date) DO UPDATE SET
        title              = COALESCE(EXCLUDED.title, diary_entries.title),
        raw_transcript     = COALESCE(EXCLUDED.raw_transcript, diary_entries.raw_transcript),
        summary            = COALESCE(EXCLUDED.summary, diary_entries.summary),
        schedule_suggestions = EXCLUDED.schedule_suggestions,
        updated_at         = NOW()
      RETURNING *, (xmax = 0) AS created
    `, [req.user.id, date, title || null, raw_transcript || null, summary || null, suggestions])

    const entry = rows[0]
    const created = entry.created

    const event = created ? 'diary:created' : 'diary:updated'
    socket.emit(event, { entry }, `user:${req.user.id}:date:${date}`)
    socket.emit(event, { entry }, `user:${req.user.id}`)

    res.status(created ? 201 : 200).json({ entry, created })
  } catch (err) {
    console.error('Error saving diary entry:', err)
    res.status(500).json({ error: 'Failed to save diary entry' })
  }
})

// PUT /api/diary/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { title, raw_transcript, summary, schedule_suggestions } = req.body

    const check = await pool.query('SELECT id, date FROM diary_entries WHERE id = $1 AND user_id = $2', [id, req.user.id])
    if (!check.rows.length) return res.status(404).json({ error: 'Entry not found' })

    const suggestionsParam = schedule_suggestions !== undefined ? JSON.stringify(schedule_suggestions) : null

    const { rows } = await pool.query(`
      UPDATE diary_entries SET
        title              = COALESCE($1, title),
        raw_transcript     = COALESCE($2, raw_transcript),
        summary            = COALESCE($3, summary),
        schedule_suggestions = COALESCE($4::jsonb, schedule_suggestions),
        updated_at         = NOW()
      WHERE id = $5 AND user_id = $6
      RETURNING *
    `, [title || null, raw_transcript || null, summary || null, suggestionsParam, id, req.user.id])

    const entry = rows[0]
    socket.emit('diary:updated', { entry }, `user:${req.user.id}:date:${entry.date}`)
    socket.emit('diary:updated', { entry }, `user:${req.user.id}`)

    res.json({ entry })
  } catch (err) {
    console.error('Error updating diary entry:', err)
    res.status(500).json({ error: 'Failed to update diary entry' })
  }
})

// DELETE /api/diary/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      'DELETE FROM diary_entries WHERE id = $1 AND user_id = $2 RETURNING id, date',
      [id, req.user.id]
    )
    if (!rows.length) return res.status(404).json({ error: 'Entry not found' })

    const { date } = rows[0]
    socket.emit('diary:deleted', { id, date }, `user:${req.user.id}:date:${date}`)
    socket.emit('diary:deleted', { id, date }, `user:${req.user.id}`)

    res.json({ message: 'Entry deleted successfully', id })
  } catch (err) {
    console.error('Error deleting diary entry:', err)
    res.status(500).json({ error: 'Failed to delete diary entry' })
  }
})

module.exports = router
