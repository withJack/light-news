import React, {useEffect, useState} from 'react'

type Summary = {title: string; summary: string; links: string[]}

export default function Home() {
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<Summary | null>(null)

  useEffect(() => {
    setLoading(true)
    fetch('/api/summarize')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [])

  return (
    <main style={{fontFamily: 'system-ui, sans-serif', padding: 24}}>
      <h1>Daily Brief</h1>
      <p>A lightweight daily summary (IT / Biotech / Politics).</p>

      {loading && <p>Loading summary…</p>}

      {data ? (
        <article>
          <h2>{data.title}</h2>
          <p>{data.summary}</p>
          <h3>Sources</h3>
          <ul>
            {data.links.map((l) => (
              <li key={l}>
                <a href={l} target="_blank" rel="noreferrer">
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </article>
      ) : (
        !loading && <p>No summary available yet.</p>
      )}
    </main>
  )
}
