# Freebuff by the numbers

A public, single-page ledger of Sarang's Freebuff activity for 21 December 2026. It is plain HTML, CSS and JavaScript with no framework, no build step and no GitHub Actions.

## Files

- `index.html` contains the page structure and a matching snapshot for direct file opens.
- `styles.css` holds the dark editorial layout, responsive rules, canvas atmosphere and motion.
- `app.js` loads the data, renders every count, chart and table, and runs the index panel, scroll rail and reveal animations.
- `data.json` is the canonical data source.
- `README.md` is this file.

## View locally

Serve the folder over HTTP:

```sh
python3 -m http.server 3000
```

Then open `http://localhost:3000/`.

You can also open `index.html` directly from disk. Browsers block `fetch()` for local files, so in that case `app.js` reads the identical snapshot inside `index.html`.

## Update the numbers

Edit `data.json`. When the site is served, each visit reads `data.json` and redraws every total, chart and table. A later job can refresh the numbers without touching the code.

For direct file opens, update the matching `<script id="data-fallback" type="application/json">` block in `index.html` too. The served page always prefers `data.json`. Sentences, captions and notes with numbers in them are computed in `app.js` from the data, so they stay in step.

### Data shape

- `meta`: `title`, `owner`, `date`, `dateLabel`, `dateShort`, `snapshotTime`, `cadence`, `heroNote`.
- `glance`: list of `{ id, value, label, note? }`. The ids are `projects`, `chats`, `running`, `artifacts` and `watchers`.
- `projects`: list of `{ name, chats }`.
- `activityByDay`: list of `{ date, chats }` with `YYYY-MM-DD` dates.
- `subagents`: `orderedToday`, `floorLabel`, `floorNote`, `totalLabel`, `pastDaysNote` and `crews` as a list of `{ name, count, note, state? }`.
- `watchers`: `total` and `items` as a list of `{ name, count }`.
- `alerts`: `sources` as a list of `{ name, count }`.
- `artifacts`: `documents`, `dailyRecapCards` and `recapsByDay` as a list of `{ date, count }`.
- `rules`: list of `{ text, em }`, where `em` is the phrase shown in italic inside `text`.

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
