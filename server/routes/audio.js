const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { pool } = require('../db');
const auth = require('../middleware/auth');

router.use(auth)

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const { v4: uuidv4 } = require('uuid');
    const ext = path.extname(file.originalname) || '.webm';
    cb(null, `audio_${Date.now()}_${uuidv4().slice(0, 8)}${ext}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) cb(null, true);
    else cb(new Error('Only audio files are allowed'), false);
  },
  limits: { fileSize: 100 * 1024 * 1024 } // 100 MB
});

// POST /api/audio/upload
router.post('/upload', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file provided' });

    const { entry_id, duration } = req.body;
    const { rows } = await pool.query(
      'INSERT INTO audio_recordings (user_id, entry_id, filename, duration) VALUES ($1, $2, $3, $4) RETURNING *',
      [req.user.id, entry_id || null, req.file.filename, parseInt(duration) || 0]
    );

    const rec = rows[0];
    res.status(201).json({ id: rec.id, filename: rec.filename, path: `/uploads/${rec.filename}`, size: req.file.size });
  } catch (err) {
    console.error('Error uploading audio:', err);
    res.status(500).json({ error: 'Failed to upload audio file' });
  }
});

// POST /api/audio/transcribe
router.post('/transcribe', async (req, res) => {
  try {
    const { text, entryId, date } = req.body;
    if (!text) return res.status(400).json({ error: 'Transcript text is required' });

    const targetDate = date || new Date().toISOString().split('T')[0];

    let entry;
    if (entryId) {
      const { rows } = await pool.query(
        `UPDATE diary_entries SET raw_transcript = $1, updated_at = NOW()
         WHERE id = $2 AND user_id = $3 RETURNING *`,
        [text, entryId, req.user.id]
      );
      entry = rows[0];
    }

    if (!entry) {
      const { rows } = await pool.query(`
        INSERT INTO diary_entries (user_id, date, raw_transcript, schedule_suggestions)
        VALUES ($1, $2, $3, '[]')
        ON CONFLICT (user_id, date) DO UPDATE SET raw_transcript = EXCLUDED.raw_transcript, updated_at = NOW()
        RETURNING *
      `, [req.user.id, targetDate, text]);
      entry = rows[0];
    }

    res.json({ entry, message: 'Transcript saved' });
  } catch (err) {
    console.error('Error saving transcript:', err);
    res.status(500).json({ error: 'Failed to save transcript' });
  }
});

// GET /api/audio/:id
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM audio_recordings WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Recording not found' });
    res.json({ recording: rows[0] });
  } catch (err) {
    console.error('Error fetching recording:', err);
    res.status(500).json({ error: 'Failed to fetch recording' });
  }
});

// DELETE /api/audio/:id
router.delete('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'DELETE FROM audio_recordings WHERE id = $1 AND user_id = $2 RETURNING *',
      [req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Recording not found' });

    const filePath = path.join(__dirname, '../uploads', rows[0].filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    res.json({ message: 'Recording deleted', id: req.params.id });
  } catch (err) {
    console.error('Error deleting recording:', err);
    res.status(500).json({ error: 'Failed to delete recording' });
  }
});

module.exports = router;
