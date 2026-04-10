const express = require('express');
const router = express.Router();
const googleCalendar = require('../services/googleCalendar');
const { pool } = require('../db');
const socket = require('../socket');
const auth = require('../middleware/auth');
const jwt = require('jsonwebtoken');

// ── Public route (no auth) — Google redirects here ──────────────────────────
router.get('/callback', async (req, res) => {
  try {
    const { code, error, state } = req.query;

    if (error) return res.redirect(`http://localhost:5173/settings?calendar_error=${encodeURIComponent(error)}`);
    if (!code || !state) return res.status(400).json({ error: 'Missing code or state' });

    let userId;
    try {
      ({ userId } = jwt.verify(state, process.env.JWT_SECRET));
    } catch {
      return res.redirect('http://localhost:5173/settings?calendar_error=Invalid+state+token');
    }

    const tokens = await googleCalendar.getTokens(code);

    await pool.query(`
      INSERT INTO calendar_tokens (user_id, access_token, refresh_token, expiry_date)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id) DO UPDATE SET
        access_token  = EXCLUDED.access_token,
        refresh_token = COALESCE(EXCLUDED.refresh_token, calendar_tokens.refresh_token),
        expiry_date   = EXCLUDED.expiry_date,
        updated_at    = NOW()
    `, [userId, tokens.access_token, tokens.refresh_token, tokens.expiry_date]);

    socket.emit('calendar:connected', { connected: true }, `user:${userId}`);
    res.redirect('http://localhost:5173/settings?calendar_connected=true');
  } catch (err) {
    console.error('Error in calendar callback:', err);
    res.redirect(`http://localhost:5173/settings?calendar_error=${encodeURIComponent(err.message)}`);
  }
});

// ── All routes below require JWT auth ────────────────────────────────────────
router.use(auth);

// GET /api/calendar/status
router.get('/status', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM calendar_tokens WHERE user_id = $1', [req.user.id]);
    const tokenRow = rows[0];
    const googleConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

    if (!tokenRow?.access_token) return res.json({ connected: false, googleConfigured });

    res.json({
      connected: true,
      googleConfigured,
      expired: tokenRow.expiry_date && Date.now() > tokenRow.expiry_date,
      canRefresh: !!tokenRow.refresh_token
    });
  } catch (err) {
    console.error('Error checking calendar status:', err);
    res.status(500).json({ error: 'Failed to check calendar status' });
  }
});

// GET /api/calendar/auth-url
router.get('/auth-url', (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return res.status(503).json({ error: 'Google Calendar not configured' });
    }
    const state = jwt.sign({ userId: req.user.id }, process.env.JWT_SECRET, { expiresIn: '10m' });
    const url = googleCalendar.getAuthUrl(state);
    res.json({ url });
  } catch (err) {
    console.error('Error generating auth URL:', err);
    res.status(500).json({ error: 'Failed to generate auth URL' });
  }
});

// GET /api/calendar/events
router.get('/events', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM calendar_tokens WHERE user_id = $1', [req.user.id]);
    const tokenRow = rows[0];
    if (!tokenRow?.access_token) return res.status(401).json({ error: 'Calendar not connected', connected: false });

    const days = parseInt(req.query.days) || 7;
    const { events, newTokens } = await googleCalendar.getUpcomingEvents(
      { access_token: tokenRow.access_token, refresh_token: tokenRow.refresh_token, expiry_date: tokenRow.expiry_date },
      days
    );

    if (newTokens) {
      await pool.query(
        'UPDATE calendar_tokens SET access_token = $1, expiry_date = $2, updated_at = NOW() WHERE user_id = $3',
        [newTokens.access_token, newTokens.expiry_date, req.user.id]
      );
    }

    socket.emit('calendar:events', { events }, `user:${req.user.id}`);
    res.json({ events });
  } catch (err) {
    console.error('Error fetching calendar events:', err);
    if (err.code === 401 || err.message?.includes('invalid_grant')) {
      await pool.query('UPDATE calendar_tokens SET access_token = NULL, refresh_token = NULL WHERE user_id = $1', [req.user.id]);
      return res.status(401).json({ error: 'Calendar authorization expired. Please reconnect.', connected: false });
    }
    res.status(500).json({ error: 'Failed to fetch calendar events', message: err.message });
  }
});

// POST /api/calendar/create-event
router.post('/create-event', async (req, res) => {
  try {
    const { title, description, date, time, duration } = req.body;
    if (!title) return res.status(400).json({ error: 'Event title is required' });

    const { rows } = await pool.query('SELECT * FROM calendar_tokens WHERE user_id = $1', [req.user.id]);
    const tokenRow = rows[0];
    if (!tokenRow?.access_token) return res.status(401).json({ error: 'Calendar not connected', connected: false });

    const { event, newTokens } = await googleCalendar.createEvent(
      { access_token: tokenRow.access_token, refresh_token: tokenRow.refresh_token, expiry_date: tokenRow.expiry_date },
      { title, description: description || '', date: date || new Date().toISOString().split('T')[0], time: time || '09:00', duration: duration || 60 }
    );

    if (newTokens) {
      await pool.query(
        'UPDATE calendar_tokens SET access_token = $1, expiry_date = $2, updated_at = NOW() WHERE user_id = $3',
        [newTokens.access_token, newTokens.expiry_date, req.user.id]
      );
    }

    res.status(201).json({ event, message: 'Event created successfully' });
  } catch (err) {
    console.error('Error creating calendar event:', err);
    res.status(500).json({ error: 'Failed to create calendar event', message: err.message });
  }
});

// DELETE /api/calendar/disconnect
router.delete('/disconnect', async (req, res) => {
  try {
    await pool.query('DELETE FROM calendar_tokens WHERE user_id = $1', [req.user.id]);
    res.json({ message: 'Calendar disconnected successfully' });
  } catch (err) {
    console.error('Error disconnecting calendar:', err);
    res.status(500).json({ error: 'Failed to disconnect calendar' });
  }
});

module.exports = router;
