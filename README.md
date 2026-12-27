# tuomassalminen.dev

My personal site. A static [Astro](https://astro.build) site, hosted on Cloudflare.

## Setup

Install [mise](https://mise.jdx.dev), then run `mise install` (gets the right Node version) and `npm ci`.

## Commands

| Command                | What it does                                                   |
| ---------------------- | -------------------------------------------------------------- |
| `npm run dev`          | Development server                                             |
| `npm run build`        | Builds the site into `dist/`                                   |
| `npm run preview`      | Serves the build with Wrangler, including the security headers |
| `npm run verify`       | Everything CI runs: types, lint, build, browser tests          |
| `npm run test:answers` | Asks the real chat a set of test questions (costs a little)    |

Text lives in `src/content/`, profile links and section names in `src/site.ts`.

## Chat

`/ask/` is answered by Claude through a small Cloudflare Worker in `src/ask/`. Claude knows only what is in
`src/ask/context.txt`, and visitors can get all of it out, so keep private things out of that file.

The Worker needs an Anthropic API key. Locally it is read from `.dev.vars` (`ANTHROPIC_API_KEY=...`), and in
production it is set with `npx wrangler secret put ANTHROPIC_API_KEY`.
