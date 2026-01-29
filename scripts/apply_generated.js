const fs = require('fs');
const path = require('path');

function main() {
  const genPath = path.join(__dirname, '..', 'data', 'generated_today.json');
  if (!fs.existsSync(genPath)) {
    console.error('generated_today.json not found');
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(genPath, 'utf8'));
  const out = [];
  const date = new Date().toISOString().slice(0,10);
  for (const [cat, doc] of Object.entries(raw)) {
    const summary = (doc.lede || '') + '\n\n' + ((doc.events || []).slice(0,10).map((e,i)=>`${i+1}. ${e}`).join('\n'))
    out.push({
      id: `${cat}-${date}`,
      category: cat,
      title: doc.title || `${cat} summary`,
      summary,
      links: doc.sources || []
    })
  }
  const outPath = path.join(__dirname, '..', 'data', 'today.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');
  console.log('Updated', outPath);
}

main();
