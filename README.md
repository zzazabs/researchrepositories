# Stacks — a personal research library

A simple research catalog, read straight from a published Google Sheet.
Add, edit, or delete entries directly in the sheet — this app just
browses, searches, and filters whatever's in it. No Google login, no
script deployment, nothing to authorize.

## What's in here

```
public/index.html               the whole app (frontend)
netlify/functions/library.mjs   fetches and parses your published sheet
netlify/functions/playlists.mjs your playlists, stored via Netlify Blobs
netlify.toml                    tells Netlify where things are
package.json                    dependency for playlist storage
```

## 1. Publish your sheet as CSV

You likely already have this from before:

1. In Google Sheets: **File → Share → Publish to web**.
2. Choose the correct tab, set the format to **Comma-separated values (.csv)**.
3. Click **Publish**, confirm, and copy the link it gives you. It looks
   like:
   `https://docs.google.com/spreadsheets/d/e/2PACX-.../pub?output=csv`

Make sure the first row of the sheet has these headers, in this exact
order:
`Title | Link | Type | TLDR | Objective | Summary | Tags | Contributor | Created At | Updated At`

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

## Adding, editing, and removing entries

All done directly in the sheet — type a new row, edit a cell, or delete
a row. Tags go in one cell, comma-separated (`onboarding, retention`).
Then hit **Refresh** in the app to pull the latest version.

## Notes and limits

- **This is read-only from the app's side**, for the library itself.
  There's no Edit or Delete button on report entries — that happens in
  the sheet. Playlists are different: those are fully managed in the
  app (create, rename, delete, add/remove reports) since they're your
  own personal organization, not part of the shared research data.
- **Playlists live in Netlify's own storage** (Netlify Blobs), separate
  from the Google Sheet. No setup needed — it works automatically once
  deployed on Netlify. Playlists reference reports by their sheet row
  number, so if you delete a row from the sheet, it'll just quietly
  disappear from any playlist it was in.
- **Dark mode** is a per-browser preference (saved in that browser only,
  via `localStorage`) — toggled with the moon/sun icon in the header.
- **Publishing has a short delay.** Google refreshes a published CSV
  every few minutes, not instantly, so a change you just made might not
  show up until you wait a bit and hit Refresh again.
- **If Refresh ever fails**, open the CSV link directly in a browser tab
  — you should see plain comma-separated text. If that fails too, the
  sheet may have gotten unpublished; redo step 1.
