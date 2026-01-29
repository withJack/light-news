import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import {execSync} from 'child_process'

if (!admin.apps.length) admin.initializeApp()
const db = admin.firestore()

const CATEGORY_KEYS: Array<{key: string; label: string}> = [
  {key: 'politics', label: 'Politics'},
  {key: 'it', label: 'IT & Biotech'}
]

async function generateSummaryForCategory(categoryKey: string) {
  // Gather recent articles (last 48 hours to ensure enough items)
  const since = Date.now() - 48 * 60 * 60 * 1000

  const q = db
    .collection('articles')
    .where('publishedAt', '>=', new Date(since))
    .where('category', '==', categoryKey)
    .orderBy('publishedAt', 'desc')
    .limit(60)

  const snaps = await q.get()
  const items = snaps.docs.map((d) => d.data()) as any[]

  // If insufficient articles, widen query to all
  if (items.length < 10) {
    const q2 = db
      .collection('articles')
      .where('category', '==', categoryKey)
      .orderBy('publishedAt', 'desc')
      .limit(200)
    const snaps2 = await q2.get()
    items.splice(0, items.length, ...snaps2.docs.map((d) => d.data()))
  }

  if (!items.length) return null

  // Build prompt: ask for at least 10 distinct events and short sources
  const extracts = items
    .map((it) => `${it.title || ''} — ${it.content ? it.content.slice(0, 300) : ''} ${it.link || ''}`)
    .slice(0, 60)
    .join('\n\n')

  const prompt = `You are a concise news summarizer. From the following article excerpts, produce a single daily article for ${categoryKey} that lists at least 10 discrete events from yesterday. For each event: one short sentence describing what happened, and one short parenthetical source reference. At the top, provide a 2-line title and a 2-3 sentence lede summarizing the main trends. Output JSON with keys: title (string), lede (string), events (array of strings), sources (array of urls). Here are the excerpts:\n\n${extracts}`

  const out = execSync(`gemini text "${prompt.replace(/"/g, '\\"')}" -o json`, {
    encoding: 'utf8',
    env: process.env
  })

  let parsed: any = {title: `${categoryKey} Summary`, lede: String(out), events: [], sources: []}
  try {
    const j = JSON.parse(out)
    parsed = {
      title: j.title || parsed.title,
      lede: j.lede || j.content || parsed.lede,
      events: j.events || j.items || [],
      sources: j.sources || j.links || []
    }
  } catch (e) {
    // fallback: place raw output into lede
    parsed.lede = String(out)
  }

  // Store one summary per category per day (use date key)
  const dateKey = new Date().toISOString().slice(0, 10)
  // Remove existing summary for this category and date
  const existing = await db
    .collection('summaries')
    .where('category', '==', categoryKey)
    .where('date', '==', dateKey)
    .get()
  const batch = db.batch()
  existing.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()

  await db.collection('summaries').add({
    category: categoryKey,
    date: dateKey,
    title: parsed.title,
    lede: parsed.lede,
    events: parsed.events,
    sources: parsed.sources,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  })

  return parsed
}

// Scheduled: run daily to generate summaries
export const scheduledDailySummaries = functions.pubsub
  .schedule('every day 05:00')
  .timeZone('UTC')
  .onRun(async () => {
    for (const cat of CATEGORY_KEYS) {
      try {
        await generateSummaryForCategory(cat.key)
      } catch (e) {
        console.error('generate failed', cat.key, e)
      }
    }
    return null
  })

// HTTP trigger: generate now (for testing)
export const summarizeNow = functions.https.onRequest(async (req, res) => {
  try {
    const forCat = req.query.category as string | undefined
    if (forCat) {
      const out = await generateSummaryForCategory(forCat)
      return res.json(out)
    }

    const results: Record<string, any> = {}
    for (const cat of CATEGORY_KEYS) {
      results[cat.key] = await generateSummaryForCategory(cat.key)
    }
    res.json(results)
  } catch (e) {
    console.error(e)
    res.status(500).send({error: 'generate-failed'})
  }
})

// HTTP: reset articles collection (DANGEROUS: deletes all documents in `articles`)
export const resetArticles = functions.https.onRequest(async (req, res) => {
  try {
    const confirm = req.query.confirm === 'true'
    if (!confirm) return res.status(400).send({error: 'confirm=true required'})

    const col = db.collection('articles')
    // delete in batches
    while (true) {
      const snaps = await col.limit(500).get()
      if (snaps.empty) break
      const batch = db.batch()
      snaps.docs.forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }

    // Optionally trigger an immediate ingestion run
    try {
      const ingestFn = require('./ingest')
      if (ingestFn && ingestFn.ingestFeeds) {
        // call ingest once
        await ingestFn.ingestFeeds(undefined as any)
      }
    } catch (e) {
      // ignore if calling module fails in cloud environment
    }

    res.json({status: 'deleted_all_and_reingested'})
  } catch (e) {
    console.error(e)
    res.status(500).send({error: 'reset-failed'})
  }
})
