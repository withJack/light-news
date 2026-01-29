import type {NextApiRequest, NextApiResponse} from 'next'
import {promises as fs} from 'fs'
import path from 'path'

type Item = {id: string; title: string; summary: string; links: string[]; category?: string}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const {category} = req.query

  // If configured to call remote Firebase Function, prefer that
  const base = process.env.FIREBASE_FUNCTIONS_BASE_URL
  if (base) {
    try {
      const r = await fetch(`${base}/summarize?category=${category || 'all'}`, {method: 'GET'})
      const json = await r.json()
      return res.status(200).json(json)
    } catch (e) {
      console.error('remote call failed', e)
    }
  }

  // Try local data/today.json first (seeded sample news)
  try {
    const fp = path.join(process.cwd(), 'data', 'today.json')
    const raw = await fs.readFile(fp, 'utf8')
    const all: Item[] = JSON.parse(raw)
    const key = (Array.isArray(category) ? category[0] : category) || 'all'
    const items = key === 'all' ? all : all.filter((i) => (i.category || '').toLowerCase() === key)
    return res.status(200).json({items})
  } catch (e) {
    // fall back to built-in mocks if file not present
    console.warn('today.json not found or invalid, falling back to mocks')
  }

  // Fallback mock data
  const sample: Record<string, Item[]> = {
    all: [
      {
        id: 'a1',
        title: 'Tech and Policy Highlights — Yesterday',
        summary:
          "Major tech firms released updates; a biotech company announced positive trial results; lawmakers debated new regulation. Here's a short, neutral summary to get started.",
        links: ['https://example.com/tech1', 'https://example.com/biotech1', 'https://example.com/politics1']
      }
    ],
    it: [
      {
        id: 'it1',
        title: 'Cloud Vendor Announces Tooling Update',
        summary: 'A major cloud provider shipped a developer tooling update improving performance and lowering CI times.',
        links: ['https://example.com/it-news']
      }
    ],
    politics: [
      {
        id: 'p1',
        title: 'Parliament Passes Key Bill',
        summary: 'Lawmakers passed a bill affecting technology regulation; implementation timeline TBD.',
        links: ['https://example.com/politics']
      }
    ]
  }

  const key = (Array.isArray(category) ? category[0] : category) || 'all'
  const items = sample[key] || sample.all
  return res.status(200).json({items})
}
