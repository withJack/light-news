import * as functions from 'firebase-functions'
import {execSync} from 'child_process'

// Example HTTP function that calls a local `gemini` CLI to summarize sources.
// In production, store API keys in Firebase Functions secrets and call the official API/SDK.

export const summarize = functions.https.onRequest(async (req, res) => {
  try {
    // Example: call `gemini` CLI with input from stored articles. This is a placeholder.
    // Make sure to add proper error handling and rate limits in a real implementation.

    const prompt = 'Summarize yesterday\'s major events in IT, biotech, and politics in 3-4 sentences.'

    // If GEMINI_API_KEY is required by CLI, ensure it is available in environment via secrets.
    // This uses a synchronous CLI call for simplicity; consider async streaming for large outputs.
    const out = execSync(`gemini text --prompt "${prompt.replace(/"/g, '\\"')}" --format json`, {
      encoding: 'utf8',
      env: process.env
    })

    // Parse CLI output (this depends on the actual CLI output format)
    let parsed = {title: 'Daily Summary', summary: String(out), links: []}
    try {
      const j = JSON.parse(out)
      parsed = {title: j.title || 'Daily Summary', summary: j.content || out, links: j.links || []}
    } catch (e) {
      // non-JSON fallback
    }

    res.json(parsed)
  } catch (err) {
    console.error(err)
    res.status(500).send({error: 'summarization-failed'})
  }
})
