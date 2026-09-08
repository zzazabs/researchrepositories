# Stacks — a personal research library

A small research catalog: paste a link to a report or slide deck, let AI
read and summarize it, then search or ask questions across everything
you've saved. Entries live in a Google Sheet, so you can fill it in by
hand, edit it in the sheet, or add/edit through the app — both stay in
sync because the sheet is the single source of truth.

## What's in here

```
public/index.html                 the whole app (frontend)
netlify/functions/library.mjs     save / list / update / delete entries (talks to your Sheet)
netlify/functions/read-source.mjs read a link and summarize it with Gemini
netlify/functions/ask.mjs         chat over your saved entries
google-apps-script.gs             paste this into your Sheet's script editor
netlify.toml                      tells Netlify where things are
package.json                      the one dependency the functions need
```

## 1. Set up the Google Sheet

You already have a sheet — the one behind the publish link you shared.
That published CSV link is read-only and updates on a delay, so it can't
be used for the app to write back into. Instead we'll add a small script
directly to the sheet that reads and writes it live, with no delay.

1. Open that spreadsheet with edit access.
2. Make sure the first row has these headers, in this order:
   `Title | Link | Type | TLDR | Objective | Summary | Tags | Contributor | Created At | Updated At`
   (if the sheet is empty, the script will add this row for you automatically)
3. Go to **Extensions → Apps Script**.
4. Delete whatever's in the editor and paste in the contents of
   `google-apps-script.gs` from this folder.
5. Optional but recommended — set a shared secret so random people with
   your URL can't read or write your sheet: click the gear icon
   (**Project Settings**) → **Script Properties** → **Add script property**
   → key `STACKS_TOKEN`, value: any random string you make up.
6. Click **Deploy → New deployment**. Choose type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Click **Deploy**. Google will ask you to authorize it — click through
   (you may see an "unverified app" warning since this is your own
   script; click **Advanced → Go to [project name] (unsafe)** to proceed,
   this is expected for personal scripts).
8. Copy the **Web app URL** it gives you (ends in `/exec`).

You can keep the sheet published as CSV too if that's useful elsewhere —
it just won't be what this app reads from anymore.

## 2. Get a free Gemini API key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in.
2. Click **Create API key** and copy it.

## 3. Deploy to Netlify

Functions need a real deploy (not the drag-and-drop upload box):

**Option A — connect a Git repo (recommended)**
1. Push this folder to a new GitHub repository.
2. In Netlify: **Add new site → Import an existing project**, pick the repo.
3. Build settings are already set via `netlify.toml`.
4. Deploy.

**Option B — Netlify CLI**
```
npm install -g netlify-cli
cd stacks-netlify
netlify init
netlify deploy --prod
```

## 4. Add environment variables in Netlify

**Site settings → Environment variables → Add a variable:**

| Key | Value |
|---|---|
| `SHEETS_WEBAPP_URL` | the Apps Script Web App URL from step 1.8 |
| `SHEETS_TOKEN` | the same value you set for `STACKS_TOKEN` in step 1.5 (leave blank if you skipped it) |
| `GEMINI_API_KEY` | the key from step 2 |

Redeploy after adding these (Netlify → Deploys → Trigger deploy).

## Filling it in manually

Add a row directly in the sheet any time, in the same column order. Tags
go in one cell, comma-separated (`onboarding, retention`). Leave "Created
At" / "Updated At" blank if you like — the app doesn't require them to
display an entry, though its own writes will fill them in automatically.

## Notes and limits

- **Row numbers are the identifier.** The app refers to entries by their
  sheet row. If you manually reorder or delete rows while editing
  something in the app, refresh the page first to avoid the app pointing
  at the wrong row.
- **What gets auto-read**: public PDF links, plain web pages, and Google
  Slides that are specifically "Published to the web." Private/shared
  Slides can't be auto-read — paste the text in instead, or fill the form
  by hand.
- **Nothing but metadata is stored**, in the sheet's columns. The full
  extracted text is used once to generate the summary, then discarded.
- **Security**: setting `STACKS_TOKEN` (step 1.5) is what stops a stranger
  who finds your Web App URL from reading or editing your sheet. Skipping
  it makes the sheet effectively public to anyone with the link.
- **Cost**: Gemini's free tier should cover normal personal use at $0.
  Netlify's free tier easily covers hosting and functions at this scale.
