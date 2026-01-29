import React, {useEffect, useState} from 'react'
import {getDb} from '../lib/firebaseClient'
import {collection, query, where, orderBy, limit, getDocs} from 'firebase/firestore'

type Item = {id: string; title: string; summary: string; links: string[]}

const CATEGORIES: {label: string; key: string}[] = [
  {label: 'All', key: 'all'},
  {label: 'IT & Biotech', key: 'it'},
  {label: 'Politics', key: 'politics'}
]

export default function Home() {
  const [active, setActive] = useState('all')
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    fetchFor(active)
  }, [active])

  async function fetchFor(category: string) {
    setLoading(true)
    try {
      const db = getDb()

      if (db) {
        // Try Firestore when DB is available
        const q = query(
          collection(db, 'summaries'),
          where('category', '==', category === 'all' ? 'it' : category),
          orderBy('date', 'desc'),
          limit(1)
        )
        const snaps = await getDocs(q)
        if (!snaps.empty) {
          const docs = snaps.docs.map((d) => d.data())
          const doc = docs[0] as any
          setItems([
            {
              id: `${doc.category}-${doc.date}`,
              title: doc.title || `${doc.category} summary`,
              summary: doc.lede || (Array.isArray(doc.events) ? (doc.events.slice(0, 5).join('\n') as string) : ''),
              links: doc.sources || []
            }
          ])
          return
        }
      }

      // fallback to API route that reads local data
      const res = await fetch(`/api/summarize?category=${category}`)
      const json = await res.json()
      setItems(json.items || [])
    } catch (e) {
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-root layout-wide">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-row">
            <h1>Daily Brief</h1>
            <button
              aria-label="Toggle theme"
              className="theme-toggle"
              onClick={() => {
                const cur = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'
                document.documentElement.dataset.theme = cur
                try {
                  localStorage.setItem('theme', cur)
                } catch (e) {}
              }}
            >
              {typeof window !== 'undefined' && document.documentElement.dataset.theme === 'light' ? '🌙' : '☀️'}
            </button>
          </div>
          <p className="tagline">Concise summaries — updated daily</p>
        </div>

        <div className="search">
          <input
            placeholder="Search summaries or topics"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <nav className="side-cats">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              className={"side-item " + (active === c.key ? 'active' : '')}
              onClick={() => setActive(c.key)}
            >
              {c.label}
            </button>
          ))}
        </nav>

        <div className="help">Inspired by Hacker News, Reddit, and Techmeme UX</div>
      </aside>

      <main className="content-panel">
        <div className="controls">
          <div className="current">{CATEGORIES.find((c) => c.key === active)?.label}</div>
        </div>

        {loading ? (
          <div className="placeholder">Loading…</div>
        ) : items.length ? (
          <div className="list">
            {items
              .filter((it) => (query ? `${it.title} ${it.summary}`.toLowerCase().includes(query.toLowerCase()) : true))
              .map((it) => (
                <article className="list-item" key={it.id}>
                  <div className="meta">
                    <span className="source">{it.links?.[0] ? new URL(it.links[0]).hostname.replace('www.', '') : 'source'}</span>
                    <span className="dot">•</span>
                    <span className="time">Yesterday</span>
                  </div>
                  <h2 className="item-title">{it.title}</h2>
                  <p className="item-summary">{it.summary}</p>
                  <div className="item-actions">
                    {it.links?.slice(0, 3).map((l) => (
                      <a key={l} href={l} target="_blank" rel="noreferrer" className="btn">
                        Read
                      </a>
                    ))}
                  </div>
                </article>
              ))}
          </div>
        ) : (
          <div className="placeholder">No summaries available for this category.</div>
        )}

        <footer className="site-footer">Made with care · Local demo · Replace with your sources</footer>
      </main>
    </div>
  )
}
