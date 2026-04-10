const Anthropic = require('@anthropic-ai/sdk');

let client = null;

function getClient() {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set');
    }
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

/**
 * Summarize a transcript and extract schedule suggestions using Claude.
 * @param {string} transcript - The raw transcript text
 * @param {string} date - The date in YYYY-MM-DD format
 * @returns {Promise<{title: string, summary: string, scheduleSuggestions: Array}>}
 */
async function summarizeTranscript(transcript, date) {
  const anthropic = getClient();

  const response = await anthropic.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 4096,
    thinking: { type: 'enabled', budget_tokens: 2048 },
    messages: [
      {
        role: 'user',
        content: `You are a personal assistant helping organize notes and schedule.

Date: ${date}
Transcript: ${transcript}

Please analyze this transcript and:
1. Create a concise, descriptive title for this recording (max 60 characters)
2. Write a clear, well-structured summary of the key points discussed
3. Extract any schedule items, appointments, tasks, deadlines, or action items mentioned

Respond with valid JSON only (no markdown code blocks, no extra text):
{
  "title": "Brief descriptive title",
  "summary": "Clear summary of key points...",
  "scheduleSuggestions": [
    {
      "title": "Event or task title",
      "description": "Brief description of what needs to happen",
      "suggestedDate": "YYYY-MM-DD or null if not mentioned",
      "suggestedTime": "HH:MM in 24h format or null if not mentioned",
      "duration": 60
    }
  ]
}`
      }
    ]
  });

  // Extract text content from response (skip thinking blocks)
  let jsonText = '';
  for (const block of response.content) {
    if (block.type === 'text') {
      jsonText = block.text;
      break;
    }
  }

  if (!jsonText) {
    throw new Error('No text response from Claude');
  }

  // Clean up the response - remove any markdown code blocks if present
  jsonText = jsonText.trim();
  if (jsonText.startsWith('```json')) {
    jsonText = jsonText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (jsonText.startsWith('```')) {
    jsonText = jsonText.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    const result = JSON.parse(jsonText);

    return {
      title: result.title || 'Untitled Note',
      summary: result.summary || 'No summary available',
      scheduleSuggestions: Array.isArray(result.scheduleSuggestions)
        ? result.scheduleSuggestions
        : []
    };
  } catch (parseErr) {
    console.error('Failed to parse Claude response as JSON:', jsonText);
    // Return a basic result if JSON parsing fails
    return {
      title: 'Note from ' + date,
      summary: jsonText.substring(0, 500),
      scheduleSuggestions: []
    };
  }
}

/**
 * Chat with Claude using diary context for schedule advice.
 * @param {Array} messages - Array of {role, content} message objects
 * @param {Object|null} diaryContext - Today's diary context
 * @param {Function} onChunk - Callback for each streamed text chunk
 */
async function chatWithContext(messages, diaryContext, onChunk) {
  const anthropic = getClient();

  let systemPrompt = `You are a helpful personal assistant for Notetaker Buddy.
You help users organize their thoughts, manage their schedule, and understand their notes.
Be concise, practical, and friendly.`;

  if (diaryContext) {
    systemPrompt += `\n\nContext from today's diary (${diaryContext.date}):`;

    if (diaryContext.title) {
      systemPrompt += `\nTitle: ${diaryContext.title}`;
    }

    if (diaryContext.summary) {
      systemPrompt += `\nSummary: ${diaryContext.summary}`;
    }

    if (diaryContext.transcript) {
      systemPrompt += `\nFull transcript: ${diaryContext.transcript.substring(0, 2000)}`;
    }

    if (diaryContext.scheduleSuggestions && diaryContext.scheduleSuggestions.length > 0) {
      systemPrompt += `\nSchedule suggestions: ${JSON.stringify(diaryContext.scheduleSuggestions)}`;
    }
  }

  // Use streaming
  const stream = anthropic.messages.stream({
    model: 'claude-opus-4-6',
    max_tokens: 2048,
    system: systemPrompt,
    messages: messages.map(m => ({
      role: m.role,
      content: m.content
    }))
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      onChunk(event.delta.text);
    }
  }

  await stream.finalMessage();
}

module.exports = { summarizeTranscript, chatWithContext };
