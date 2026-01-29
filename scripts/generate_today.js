const {execSync} = require('child_process');
const fs = require('fs');
const path = require('path');

// Load .env.local if present (simple KEY=VALUE parser) to populate process.env without exposing key on the command line
;(function loadDotEnv() {
  try {
    const envPath = path.join(__dirname, '..', '.env.local')
    if (!fs.existsSync(envPath)) return
    const raw = fs.readFileSync(envPath, 'utf8')
    raw.split(/\r?\n/).forEach((line) => {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
      if (!m) return
      const key = m[1]
      let val = m[2] || ''
      // remove surrounding quotes
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (!process.env[key]) process.env[key] = val
    })
  } catch (e) {
    // ignore
  }
})()

function loadArticles() {
  const fp = path.join(__dirname, '..', 'data', 'today.json');
  if (!fs.existsSync(fp)) {
    console.error('data/today.json not found');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(fp, 'utf8'));
}

function groupByCategory(articles) {
  const map = {};
  for (const a of articles) {
    const cat = (a.category || 'it').toLowerCase();
    if (!map[cat]) map[cat] = [];
    map[cat].push(a);
  }
  return map;
}

function buildPrompt(category, items) {
  const extracts = items
    .map((it) => `${it.title} — ${it.summary || ''} ${it.links ? it.links.join(' ') : ''}`)
    .join('\n\n');
  return `You are a concise news summarizer. From the following article excerpts for category ${category}, produce a single daily article that lists at least 10 discrete events from today. For each event: one short sentence describing what happened, followed by a parenthetical short source reference. At the top, provide a 2-line title and a 2-3 sentence lede summarizing the main trends. Output JSON with keys: title (string), lede (string), events (array of strings), sources (array of urls). Here are the excerpts:\n\n${extracts}`;
}

function callGemini(prompt) {
  // Call the gemini CLI; ensure it's installed globally.
  try {
    const out = execSync(`gemini text "${prompt.replace(/"/g, '\\"')}" -o json`, {
      encoding: 'utf8',
      env: process.env,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    return out;
  } catch (e) {
    console.error('gemini CLI call failed:', e.message || e);
    if (e.stdout) console.error('stdout:', e.stdout.toString());
    if (e.stderr) console.error('stderr:', e.stderr.toString());
    throw e
  }
}

async function fallbackFromFeeds(category) {
  const Parser = require('rss-parser')
  const parser = new Parser()
  const FEEDS = {
    politics: [
      'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml',
      'https://feeds.bbci.co.uk/news/politics/rss.xml',
      'https://www.theguardian.com/politics/rss'
    ],
    it: [
      'https://hnrss.org/frontpage',
      'https://techmeme.com/feed.xml',
      'https://techcrunch.com/feed/',
      'https://www.theverge.com/rss/index.xml',
      'https://www.nature.com/subjects/biotechnology.rss'
    ]
  }

  const feeds = FEEDS[category] || FEEDS.it
  const items = []
  for (const url of feeds) {
    try {
      const feed = await parser.parseURL(url)
      for (const it of feed.items || []) {
        items.push({title: it.title || '', link: it.link || url, pubDate: it.isoDate || it.pubDate || ''})
        if (items.length >= 40) break
      }
    } catch (e) {
      // ignore feed errors
    }
    if (items.length >= 40) break
  }

  // Compose at least 10 events from top items
  const events = items.slice(0, 10).map((it, idx) => `${it.title} (${it.link})`)
  const title = `${category.toUpperCase()} — Top ${events.length} events`;
  const lede = `Top ${events.length} items aggregated from public feeds for ${category}.`;
  return {title, lede, events, sources: items.slice(0, 10).map((i) => i.link)}
}

async function main() {
  const articles = loadArticles();
  const grouped = groupByCategory(articles);
  const results = {};
  for (const [cat, items] of Object.entries(grouped)) {
    const prompt = buildPrompt(cat, items);
    console.log(`Generating summary for ${cat} with ${items.length} seed articles...`);
    try {
      const out = callGemini(prompt);
      let parsed = null;
      try {
        parsed = JSON.parse(out);
      } catch (e) {
        parsed = {title: `${cat} summary`, lede: out, events: [], sources: []};
      }
      results[cat] = parsed;
    } catch (e) {
      console.warn(`Gemini failed for ${cat}, falling back to RSS aggregation.`);
      const fallback = await fallbackFromFeeds(cat);
      results[cat] = fallback;
    }
  }
  const outPath = path.join(__dirname, '..', 'data', 'generated_today.json');
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2), 'utf8');
  console.log('Wrote generated summaries to', outPath);
  console.log(JSON.stringify(results, null, 2));
}

main();
