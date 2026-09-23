# Stacks — Research Repository

A research repository built around one question: *"I have a problem —
can I find existing evidence that helps?"* It reads from a published
Google Sheet (no login), lets you search and browse by product/topic,
and surfaces related research automatically by shared tags. Playlists
let you collect related reports under your own name.

## What's in here

```
public/index.html               the whole app (frontend)
netlify/functions/library.mjs   fetches and parses your published sheet
netlify/functions/playlists.mjs your playlists, stored via Netlify Blobs
netlify.toml                    tells Netlify where things are
package.json                    dependency for playlist storage
```

## The sheet — same structure as before

`Title | Link | Type | TLDR | Objective | Summary | Tags | Contributor | Created At | Updated At`

Two meanings shifted slightly, values only — no column changes:

- **Type** now means *research method* (Survey, Usability, Desk
  Research, Workshop, Competitive, Framework, etc.), not file format.
  Use whatever value makes sense to you; the app just displays and
  filters on whatever text is there.
- **Tags** work exactly as before (plain, comma-separated) — but now
  optionally support a lightweight convention for richer filtering:
  - `product:pricing` → shows under **Browse by product** on the homepage
  - `topic:value` → shows under the **Topic** filter
  - `journey:evaluate` → shows under the **Journey** filter
  - anything without a prefix (`checkout`, `onboarding`, …) still works
    exactly as before, just bucketed under **Other tags**

  You don't have to retag anything existing — untagged data still
  filters and browses fine. Add the prefixes gradually, only where they
  help.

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

## 3. Add the environment variable

**Site settings → Environment variables → Add a variable:**

| Key | Value |
|---|---|
| `SHEETS_CSV_URL` | the published CSV link from step 1 |

Redeploy after adding it (Netlify → Deploys → Trigger deploy).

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
- **Insights** is a placeholder tab for now, disabled — the Research
  side was the priority per the product brief. Happy to build it out
  next once Research is dialed in.
- **Publishing has a short delay.** Google refreshes a published CSV
  every few minutes, not instantly — a change you just made might not
  show until you wait a bit and hit Refresh.
