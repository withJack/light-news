import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import Parser from 'rss-parser'

const parser = new Parser()

// Map feeds to categories. We will treat 'it' to include tech and biotech overlaps.
const FEED_MAP: Record<string, 'politics' | 'it'> = {
  // Politics (traditional outlets)
  'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml': 'politics',
  'https://feeds.bbci.co.uk/news/politics/rss.xml': 'politics',
  'https://www.theguardian.com/politics/rss': 'politics',

  // IT / Biotech / Tech aggregation
  'https://hnrss.org/frontpage': 'it',
  'https://techmeme.com/feed.xml': 'it',
  'https://www.theverge.com/rss/index.xml': 'it',
  'https://techcrunch.com/feed/': 'it',
  'https://www.nature.com/subjects/biotechnology.rss': 'it'
}

const FEEDS = Object.keys(FEED_MAP)

if (!admin.apps.length) admin.initializeApp()
const db = admin.firestore()

export const ingestFeeds = functions.pubsub
  .schedule('every 1 hours')
  .onRun(async (context) => {
    console.log('Ingest job starting')
    for (const url of FEEDS) {
      try {
        const feed = await parser.parseURL(url)
        for (const item of feed.items || []) {
          const id = item.guid || item.link || `${feed.title}-${item.title}`
          const docRef = db.collection('articles').doc(id)
          const existing = await docRef.get()
          const publishedAt = item.isoDate ? new Date(item.isoDate) : new Date()

          const category = FEED_MAP[url] || 'it'

          if (!existing.exists) {
            await docRef.set({
              title: item.title || '',
              link: item.link || '',
              content: item.contentSnippet || item.content || '',
              feed: feed.title || url,
              category,
              publishedAt,
              fetchedAt: admin.firestore.FieldValue.serverTimestamp()
            })
          }
        }
      } catch (e) {
        console.error('feed failed', url, e)
      }
    }
    console.log('Ingest job completed')
    return null
  })
