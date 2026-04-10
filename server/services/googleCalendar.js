const { google } = require('googleapis');
const { OAuth2Client } = require('google-auth-library');

function createOAuth2Client() {
  return new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/api/calendar/callback'
  );
}

/**
 * Get Google OAuth authorization URL
 * @returns {string} Authorization URL
 */
function getAuthUrl(state) {
  const oauth2Client = createOAuth2Client();

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/calendar.events'
    ],
    prompt: 'consent',
    state
  });
}

/**
 * Exchange authorization code for tokens
 * @param {string} code - Authorization code from OAuth callback
 * @returns {Promise<Object>} Token object
 */
async function getTokens(code) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

/**
 * Create an OAuth2 client with tokens, handling refresh if needed
 * @param {Object} tokens - Token object with access_token, refresh_token, expiry_date
 * @returns {OAuth2Client} Configured OAuth2 client
 */
function createAuthorizedClient(tokens) {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials(tokens);
  return oauth2Client;
}

/**
 * Get upcoming calendar events
 * @param {Object} tokens - OAuth tokens
 * @param {number} days - Number of days to look ahead
 * @returns {Promise<{events: Array, newTokens: Object|null}>}
 */
async function getUpcomingEvents(tokens, days = 7) {
  const oauth2Client = createAuthorizedClient(tokens);

  // Listen for token refresh
  let newTokens = null;
  oauth2Client.on('tokens', (refreshedTokens) => {
    newTokens = {
      ...tokens,
      access_token: refreshedTokens.access_token,
      expiry_date: refreshedTokens.expiry_date
    };
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const now = new Date();
  const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: now.toISOString(),
    timeMax: futureDate.toISOString(),
    maxResults: 50,
    singleEvents: true,
    orderBy: 'startTime'
  });

  const events = (response.data.items || []).map(event => ({
    id: event.id,
    title: event.summary || '(No title)',
    description: event.description || '',
    start: event.start?.dateTime || event.start?.date,
    end: event.end?.dateTime || event.end?.date,
    isAllDay: !event.start?.dateTime,
    location: event.location || '',
    htmlLink: event.htmlLink
  }));

  return { events, newTokens };
}

/**
 * Create a calendar event
 * @param {Object} tokens - OAuth tokens
 * @param {Object} eventData - Event details
 * @returns {Promise<{event: Object, newTokens: Object|null}>}
 */
async function createEvent(tokens, eventData) {
  const oauth2Client = createAuthorizedClient(tokens);

  let newTokens = null;
  oauth2Client.on('tokens', (refreshedTokens) => {
    newTokens = {
      ...tokens,
      access_token: refreshedTokens.access_token,
      expiry_date: refreshedTokens.expiry_date
    };
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const { title, description, date, time, duration } = eventData;

  // Parse date and time
  let startDateTime, endDateTime;

  if (time) {
    // Specific time provided
    const [hours, minutes] = time.split(':').map(Number);
    startDateTime = new Date(`${date}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`);
    endDateTime = new Date(startDateTime.getTime() + (duration || 60) * 60 * 1000);

    const event = {
      summary: title,
      description: description || '',
      start: { dateTime: startDateTime.toISOString() },
      end: { dateTime: endDateTime.toISOString() }
    };

    const response = await calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });

    return {
      event: {
        id: response.data.id,
        title: response.data.summary,
        start: response.data.start.dateTime,
        end: response.data.end.dateTime,
        htmlLink: response.data.htmlLink
      },
      newTokens
    };
  } else {
    // All-day event
    const event = {
      summary: title,
      description: description || '',
      start: { date },
      end: { date }
    };

    const response = await calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });

    return {
      event: {
        id: response.data.id,
        title: response.data.summary,
        start: response.data.start.date,
        end: response.data.end.date,
        isAllDay: true,
        htmlLink: response.data.htmlLink
      },
      newTokens
    };
  }
}

module.exports = { getAuthUrl, getTokens, getUpcomingEvents, createEvent };
