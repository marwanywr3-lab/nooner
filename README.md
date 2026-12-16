# nooner

A block-based notes app with nested pages and an AI writing assistant. English by default, Arabic (RTL) as an option. No database: your pages are saved in your browser.

**Open it:** https://marwanywr3-lab.github.io/nooner/

The web link runs everything except AI. AI needs the local server below, so that no API key is ever exposed on a public page.

## Run locally (with AI)
Requires Node 22+.

```powershell
npm install
```

```powershell
npm start
```

Then open http://localhost:4180

## Enable AI
1. Copy `.env.example` to `.env`.
2. **Claude** (`claude-haiku-5-5` or `claude-sonnet-5-5`): run `ant auth login` (browser sign-in to a Claude Console account, separate from claude.ai), or set `ANTHROPIC_API_KEY` in `.env`. If you use Claude Code and it warns that its own `/login` is expiring or has ended, run `/login` first; otherwise it can switch to the Console sign-in without asking, which sends the conversation to that organization and bills it.
3. **Google** (`gemini-3.8-flash` or `gemini-4-hydrogen`): set `GEMINI_API_KEY` from Google AI Studio in `.env`.
4. Restart the server.

Every model request is billed to your account. Never share `.env`.

## Notes
- With Sonnet 5.5, server-side fallback is on: if the model declines a request, Anthropic reruns it on another model. Remove `fallbacks` and `betas` in `server/providers.js` to turn it off.
- Google requests are sent with `store: false`.
- "Replace text" can drop block colors and some formatting; `Ctrl+Z` undoes it.
- Back up from the sidebar. Clearing browser data deletes your pages.
- The local server listens on your machine only and is not meant to be hosted.

## Test
```powershell
npm test
```
