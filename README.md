# Daily Brief — Starter

This scaffold provides a minimal Next.js + Firebase starter for a daily summarization homepage.

Quick local steps (macOS):

1. Install Node.js (v18+ recommended) and `npm`.
2. Install dependencies:

```bash
npm install
cd functions && npm install
```

3. Copy environment example:

```bash
cp .env.local.example .env.local
# fill values
```

4. Run Next dev server:

```bash
npm run dev
```

5. Run Firebase Functions emulator (optional):

```bash
npm run functions:serve
```

Notes and next steps:
- Git: Initialize with `git init` and push to GitHub. There is a sample GitHub Actions workflow in `.github/workflows/ci.yml`.
- Deployment: You can deploy the frontend to Cloudflare Pages (preferred for static export) or Firebase Hosting. See `firebase.json` and CI workflow for examples.
- Gemini CLI: Add `GEMINI_API_KEY` as a Firebase Functions secret and call it from server-side functions. See `functions/src/index.ts` for an example skeleton that calls a local `gemini` CLI.

Security: Never commit real secrets. Use Firebase Functions secrets or GitHub Secrets for CI/CD.
