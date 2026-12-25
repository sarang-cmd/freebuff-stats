# Freebuff by the numbers

A public, single-page ledger of Sarang's Freebuff activity for 21 December 2026. It is plain HTML, CSS and JavaScript with no framework, no build step and no GitHub Actions.

## Files

- `index.html` contains the page structure and a matching snapshot for direct file opens.
- `styles.css` holds the dark editorial layout, responsive rules, canvas atmosphere and motion.
- `app.js` loads the data, renders every count, chart and table, and runs the index panel, scroll rail and reveal animations.
- `tokens.js` renders the Tokens and burn and Tokenmaxxing sections from the token and burn fields.
- `data.json` is the canonical data source.
- `README.md` is this file.

## View locally

Serve the folder over HTTP:

```sh
python3 -m http.server 3000
```

Then open `http://localhost:3000/`.

You can also open `index.html` directly from disk. Browsers block `fetch()` for local files, so in that case `app.js` reads the identical snapshot inside `index.html`.

## Nightly refresh

A Cloudflare Worker checks the repository every 5 minutes. On each check, it reads `data.json` and `index.html` from `main` and compares the `data.json` snapshot with the inline snapshot in `index.html`.

When the two snapshots differ, the Worker stamps `meta.refreshedAt`, validates the snapshot, and writes two files in one commit on `main`:

- `data.json`, the canonical data served with the page.
- The `<script id="data-fallback" type="application/json">` block in `index.html`, with the same data for direct file opens.

When the two snapshots match, the Worker makes no commit.

GitHub Pages serves the new files after its normal build, usually within a minute.

The Worker is `freebuff-stats-refresh`. Its health endpoint is `https://freebuff-stats-refresh.scmd.workers.dev/`. It runs on a Cloudflare cron trigger, not a GitHub Actions workflow.

The Worker authenticates as a private GitHub App named `Freebuff Stats Refresh`, installed on this repository only. The app has `Contents: Read and write` for `sarang-cmd/freebuff-stats`. Its private key lives in Cloudflare Workers KV. Each run mints a short-lived installation token, so no personal access token is needed.

To set up or reconnect the app, open `https://freebuff-stats-refresh.scmd.workers.dev/setup`. The page asks GitHub to create the app, then asks you to install it on `sarang-cmd/freebuff-stats`.

To publish new numbers, write a complete dashboard snapshot to `data.json` on `main`. The next check, within 5 minutes, stamps it, updates the inline snapshot in `index.html` to match, and commits both files. The job rejects a snapshot that is missing required sections or contains an em dash or en dash.

### Data shape

- `meta`: `title`, `owner`, `date`, `dateLabel`, `dateShort`, `snapshotTime`, `cadence`, `heroNote`. The Worker stamps `refreshedAt`, an ISO UTC time, when it syncs a new snapshot.
- `glance`: list of `{ id, value, label, note? }`. The ids are `projects`, `chats`, `running`, `artifacts` and `watchers`.
- `projects`: list of `{ name, chats }`.
- `activityByDay`: list of `{ date, chats }` with `YYYY-MM-DD` dates.
- `subagents`: `orderedToday`, `floorLabel`, `floorNote`, `totalLabel`, `pastDaysNote` and `crews` as a list of `{ name, count, note, state? }`.
- `watchers`: `total` and `items` as a list of `{ name, count }`.
- `alerts`: `sources` as a list of `{ name, count }`.
- `artifacts`: `documents`, `dailyRecapCards` and `recapsByDay` as a list of `{ date, count }`.
- `tokens`: `total`, `input`, `output`, `costUsd`, `savedUsd`, `peakDay` as `{ date, tokens }`, `currentStreak`, `longestStreak`, `recent` as `{ days, messages, total, input, cacheRead, output }`, `mostInChat` as `{ name, tokens }`, `byDay` as a list of `{ date, tokens }`, `source` and `note`. Any figure may be `null` or an empty list. The page uses `recent.input` and `recent.output` on the input and output cards when lifetime input and output are empty, and labels those cards with the recent window.
- `burned`: `today` as `{ used, limit, remaining? }` in freebucks, `peak` as `{ date, used, limit }`, `byDay` as a list of `{ date, used, limit }`, `source` and `note`.
- `tokenmaxxing`: `peakDay` as `{ date, tokens }`, `mostInChat` as `{ name, tokens }`, `closestToLimit` as `{ date, used, limit, percent? }`, `daysAtLimit` and `note`. The page falls back to `tokens` and `burned` when these are empty.
- `rules`: list of `{ text, em }`, where `em` is the phrase shown in italic inside `text`.

### Token, burn and tokenmaxxing data

The page shows tokens, burn and tokenmaxxing in chapters 07 and 08. Every value reads from the fields above. When a field is empty, the page shows `Not yet` and names the field and its source. No token figure is estimated. Burn is measured in freebucks, where one hour equals 5 freebucks.

Real sources for these fields:

- Freebuff account Usage settings (`freebuff.com/?settings=usage`) show spend and allowance over time, and provider cost.
- The Freebuff CLI `/usage` and `/stats` commands print the account usage summary.
- The usage summary carries lifetime tokens (`totalTokens`, `inputTokens`, `outputTokens`, `costUsd`), the first token date, the peak token day, token days for the activity map, recent usage and sessions by model. Map these to `tokens`.
- The session snapshot from `GET /api/v1/freebuff/session` carries daily freebucks (`limit`, `spent`, `remaining`) and the wallet. Map these to `burned.today` and `burned.byDay`.
- Session charges show freebucks charged and returned per session. Use them for daily burn history in `burned.byDay` and `burned.peak`.
- Freebuff usage summaries are per account day, not per chat, so `tokens.mostInChat` needs a measured figure from another source before it can be filled.

## Design and behavior

- Dark editorial layout with a warm orange accent, hairline rules, a serif and mono type pairing and generous spacing.
- Fraunces, Instrument Sans and DM Mono load from Google Fonts. Local serif, sans and mono fallbacks are declared in `styles.css`.
- Counts count up when they enter the viewport.
- Horizontal bars, vertical bars, alert bars and tally marks draw in on scroll.
- A canvas layer draws slow stars and quiet grain behind the page.
- A vertical scroll progress rail with chapter ticks appears on wide screens. A thin top bar shows progress on smaller screens.
- `Index` in the top bar opens a chapter list. It closes with `Escape`, a link click or the `Close` button and keeps keyboard focus inside the open panel.
- Every animation checks `prefers-reduced-motion`. With reduced motion, counts, bars, reveals and the canvas show their final state and the canvas stops animating.
- The page was checked at desktop and phone widths.

## Publish

The site publishes from the `main` branch, repository root, with GitHub Pages. There is no workflow file and no build output.
