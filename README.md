# Stacks — Research Repository

A research repository built around one question: *"I have a problem —
can I find existing evidence that helps?"* It reads from a published
Google Sheet (no login), lets you search and filter by type and topic,
surfaces related research automatically by shared tags/topics, and has
an Ask tab that points to existing entries that might help — like a
librarian, never a knowledge creator. Playlists let you collect related
reports under your own name.

## What's in here

```
public/index.html               the whole app (frontend)
netlify/functions/library.mjs   fetches and parses your published sheet
netlify/functions/ask.mjs       the Ask tab — suggests existing entries via Gemini
netlify/functions/playlists.mjs your playlists, stored via Netlify Blobs
netlify.toml                    tells Netlify where things are
package.json                    dependency for playlist storage
```

## The sheet — one new column added at the end

`Title | Link | Type | TLDR | Objective | Summary | Tags | Contributor | Created At | Updated At | Topic`

**Add "Topic" as an 11th column, after "Updated At"** — appending it at
the end keeps every existing column's position unchanged, so nothing
else in the sheet needs to move.

- **Topic** is what drives color-coding and the Topic filter now. Put
  one or more values in the cell, comma-separated if more than one
  (e.g. `Music, Identity`). Each distinct topic value gets its own
  consistent color, generated from the text — no palette to maintain
  by hand.
- **Type** now means *research method* (Survey, Usability, Desk
  Research, Workshop, Competitive, Framework, etc.), not file format.
  It's a plain filter now (multiselect, no color) — Topic carries the
  color identity instead, since Type values were getting too varied
  and specific to read as colors cleanly.
- **Tags** still work exactly as before (plain, comma-separated), with
  one optional lightweight convention still supported for anyone who
  already used it:
  - `journey:evaluate` → shows under the **Journey** filter
  - `topic:value` → still recognized and merged into Topic filtering,
    for backward compatibility, but going forward just use the new
    Topic column instead
  - anything else (`checkout`, `onboarding`, …) shows under **Tags**

  Two more optional tag values are recognized specially and won't show
  up as browsable tags: `needs-review` and `archived`. Add either to an
  entry's Tags cell and a small status badge appears on that entry (not
  forced onto every card).

## 1. Publish your sheet as CSV

1. In Google Sheets: **File → Share → Publish to web**.
2. Choose the correct tab, format **Comma-separated values (.csv)**.
3. Publish, confirm, copy the link — looks like:
   `https://docs.google.com/spreadsheets/d/e/2PACX-.../pub?output=csv`

## 2. Deploy to Netlify

**Option A — connect a Git repo (recommended)**
1. Push this folder to a new GitHub repository.
2. In Netlify: **Add new site → Import an existing project**, pick the repo.
3. Deploy — `netlify.toml` already has the right settings.

**Option B — Netlify CLI**
```
npm install -g netlify-cli
cd stacks-netlify
netlify init
netlify deploy --prod
```

## 3. Add the environment variables

**Site settings → Environment variables → Add a variable:**

| Key | Value |
|---|---|
| `SHEETS_CSV_URL` | the published CSV link from step 1 |
| `GEMINI_API_KEY` | a free key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) — powers the Ask tab |

Redeploy after adding these (Netlify → Deploys → Trigger deploy).

## How Ask works

The Ask tab is a librarian, not a chat assistant. When you ask a
question, the server sends Gemini only lightweight catalog data for
every entry — title, TL;DR, objective, type, topics, tags — never the
full Summary or the source link. Gemini's only job is to pick which
existing rows might be relevant and say why in a short phrase; it never
writes or paraphrases a finding. The cards it returns are your own
data, rendered the normal way — nothing shown comes from the model
except the one-line "why this" note under each card.

If nothing in your library is relevant, it says so rather than
stretching to fill the silence.

**A note on the API itself**: this calls Google's classic `generateContent`
endpoint (`generativelanguage.googleapis.com/v1beta/models/.../generateContent`),
not the newer "Interactions API" — the newer one is still maturing and
gave inconsistent results with the current `AQ.`-format API keys during
testing. `generateContent` is older but far more stable and better
documented. If Ask ever errors, check the Netlify function logs for
`ask` first (Logs → Functions) — the real error, including anything
Gemini itself returns, is logged there.

## How search and related research work

- **Search** matches title, TL;DR, objective, summary, tags, and
  contributor — no separate index, just a live filter over what's
  loaded.
- **Related research** (shown at the bottom of each entry's detail
  view) is a simple deterministic match: entries sharing the most tags
  with the current one, most-shared first, top 4 shown. No ranking
  algorithm beyond that.

## Notes and limits

- **Research entries are read-only from the app's side** — add, edit,
  or remove rows directly in the sheet. Playlists are the exception:
  those are fully managed in the app, since they're your own personal
  organization, not shared research data.
- **Playlists live in Netlify's own storage** (Netlify Blobs), separate
  from the Sheet. No setup needed. They reference reports by sheet row
  number, so deleting a row also quietly drops it from any playlist.
- **Dark mode** is a per-browser preference (`localStorage`), toggled
  with the icon in the header.
- **Filters are hierarchical.** Type is the top-level facet — its
  options always reflect your full library (narrowed only by search
  text), never by what you've picked in Topic/Journey/Tags. Those three
  narrow each other and are narrowed by Type, but nothing feeds back up
  to Type. So picking a Type eliminates irrelevant Tags below it, but
  picking a Tag never changes what Types are available.
- **Publishing has a short delay.** Google refreshes a published CSV
  every few minutes, not instantly — a change you just made might not
  show until you wait a bit and hit Refresh.
