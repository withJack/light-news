// Lightweight API route used for local development. In production, route to your Firebase Function.

import type {NextApiRequest, NextApiResponse} from 'next'

type Resp = {title: string; summary: string; links: string[]}

export default async function handler(req: NextApiRequest, res: NextApiResponse<Resp>) {
  // If deployed, you can set FIREBASE_FUNCTIONS_BASE_URL to call the remote function
  const base = process.env.FIREBASE_FUNCTIONS_BASE_URL
  if (base) {
    try {
      const r = await fetch(`${base}/summarize`, {method: 'POST'})
      const json = await r.json()
      return res.status(200).json(json)
    } catch (e) {
      console.error('remote call failed', e)
    }
  }

  // Fallback: return a dummy summary for local dev
  return res.status(200).json({
    title: 'Sample — Yesterday in Tech & Politics',
    summary:
      'Apple announced an update to their developer tools; a biotech startup closed Series B; major legislation passed in parliament. (This is a placeholder summary for local development.)',
    links: ['https://example.com/it-news', 'https://example.com/biotech', 'https://example.com/politics']
  })
}
