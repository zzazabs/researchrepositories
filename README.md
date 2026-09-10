# Stacks — a personal research library

A simple research catalog backed by a Google Sheet. Add new entries by
typing a row directly into the sheet. Use this app to browse, search,
filter, edit, or delete entries — all changes go straight to the same
sheet, live, with no delay.

## What's in here

```
public/index.html             the whole app (frontend)
netlify/functions/library.mjs reads, edits, and deletes rows in your Sheet
google-apps-script.gs         paste this into your Sheet's script editor
netlify.toml                  tells Netlify where things are
package.json                  no external dependencies needed
```

## 1. Set up the Google Sheet

1. Open the spreadsheet you want to use as your library, with edit access.
2. Make sure the first row has these headers, in this exact order:
   `Title | Link | Type | TLDR | Objective | Summary | Tags | Contributor | Created At | Updated At`
   (if the sheet is empty, the script adds this row automatically the
   first time it runs)
3. Go to **Extensions → Apps Script**.
4. Delete whatever's in the editor and paste in the contents of
   `google-apps-script.gs` from this folder.
5. Optional but recommended — stop random people from reading or editing
   your sheet if they ever find the URL: click the gear icon
   (**Project Settings**) → **Script Properties** → **Add script property**
   → key `STACKS_TOKEN`, value: any random string you make up.
6. Click **Deploy → New deployment**. Choose type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Click **Deploy** and authorize it (click through the "unverified app"
   warning — it's your own script, this is expected).
8. Copy the **Web app URL** (ends in `/exec`).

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

## 3. Add environment variables in Netlify

**Site settings → Environment variables → Add a variable:**

| Key | Value |
|---|---|
| `SHEETS_WEBAPP_URL` | the Apps Script Web App URL from step 1.8 |
| `SHEETS_TOKEN` | the same value you set for `STACKS_TOKEN` in step 1.5 (leave blank if you skipped it) |

Redeploy after adding these (Netlify → Deploys → Trigger deploy).

## Adding and editing entries

- **New entries**: type a new row directly into the sheet, in the same
  column order. Tags go in one cell, comma-separated
  (`onboarding, retention`). Then hit **Refresh** in the app.
- **Editing or deleting**: do it either place — directly in the sheet, or
  by clicking an entry in the app and using Edit / Delete. Both write to
  the same sheet, so they always stay in sync.

## If something's not showing up

Test the Apps Script connection directly: open your Web App URL in a
browser tab, with `?token=YOUR_TOKEN` on the end (or no `?token=` at all
if you skipped step 1.5). You should see raw JSON with your entries. If
you don't, the problem is the Apps Script deployment, not Netlify — check
that "Who has access" is set to **Anyone**, and that the URL in Netlify's
`SHEETS_WEBAPP_URL` matches exactly (it should end in `/exec`, not
`/edit`).

## Notes and limits

- **Row numbers are the identifier.** The app refers to entries by their
  sheet row. If you reorder or delete rows manually while mid-edit in the
  app, refresh first to avoid pointing at the wrong row.
- **Security**: setting `STACKS_TOKEN` (step 1.5) is what stops a stranger
  who finds your Web App URL from reading or editing your sheet. Skipping
  it makes the sheet effectively public to anyone with the link.
