/**
 * Stacks — Google Sheet backend
 *
 * Paste this whole file into Extensions > Apps Script for the sheet you
 * want to use as your library, then deploy it as a Web App (see the
 * README for the exact steps). This script is the only thing that talks
 * directly to the sheet — the Netlify app calls it over HTTPS.
 *
 * Expected columns, in this exact order, starting at column A:
 * Title | Link | Type | TLDR | Objective | Summary | Tags | Contributor | Created At | Updated At
 *
 * If your sheet's first row doesn't have headers yet, this script adds
 * them automatically the first time it runs.
 */

const SHEET_NAME = 'Sheet1'; // change this if your tab has a different name
const TOKEN_PROPERTY = 'STACKS_TOKEN'; // set in Project Settings > Script Properties (optional but recommended)

const HEADERS = ['Title', 'Link', 'Type', 'TLDR', 'Objective', 'Summary', 'Tags', 'Contributor', 'Created At', 'Updated At'];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  }
  return sheet;
}

function checkToken_(token) {
  const expected = PropertiesService.getScriptProperties().getProperty(TOKEN_PROPERTY);
  return !expected || expected === token; // if no token is set, access is open — set one for real use
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function rowToEntry_(row, rowNumber) {
  return {
    row: rowNumber,
    title: row[0] || '',
    link: row[1] || '',
    linkType: row[2] || 'link',
    tldr: row[3] || '',
    objective: row[4] || '',
    summary: row[5] || '',
    tags: String(row[6] || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean),
    contributor: row[7] || '',
    createdAt: row[8] || '',
    updatedAt: row[9] || ''
  };
}

function entryToRow_(entry) {
  return [
    entry.title || '',
    entry.link || '',
    entry.linkType || 'link',
    entry.tldr || '',
    entry.objective || '',
    entry.summary || '',
    Array.isArray(entry.tags) ? entry.tags.join(', ') : (entry.tags || ''),
    entry.contributor || '',
    entry.createdAt || '',
    entry.updatedAt || ''
  ];
}

function doGet(e) {
  if (!checkToken_(e.parameter.token)) {
    return jsonOut_({ error: 'Unauthorized' });
  }
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonOut_({ entries: [] });

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const entries = [];
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const isBlank = row.every(function (c) { return c === '' || c === null; });
    if (isBlank) continue;
    entries.push(rowToEntry_(row, i + 2)); // +2: row 1 is the header, arrays are 0-indexed
  }
  entries.reverse(); // show most recently added first
  return jsonOut_({ entries: entries });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut_({ error: 'Invalid JSON' });
  }
  if (!checkToken_(body.token)) {
    return jsonOut_({ error: 'Unauthorized' });
  }
  const sheet = getSheet_();

  if (body.action === 'create') {
    const now = new Date().toISOString();
    const entry = body.entry || {};
    entry.createdAt = now;
    entry.updatedAt = now;
    sheet.appendRow(entryToRow_(entry));
    const row = sheet.getLastRow();
    return jsonOut_({ entry: rowToEntry_(entryToRow_(entry), row) });
  }

  if (body.action === 'update') {
    const row = body.row;
    if (!row) return jsonOut_({ error: 'Missing row' });
    const existingValues = sheet.getRange(row, 1, 1, HEADERS.length).getValues()[0];
    const existing = rowToEntry_(existingValues, row);
    const updated = Object.assign({}, existing, body.entry || {});
    updated.updatedAt = new Date().toISOString();
    sheet.getRange(row, 1, 1, HEADERS.length).setValues([entryToRow_(updated)]);
    return jsonOut_({ entry: rowToEntry_(entryToRow_(updated), row) });
  }

  if (body.action === 'delete') {
    const row = body.row;
    if (!row) return jsonOut_({ error: 'Missing row' });
    sheet.deleteRow(row);
    return jsonOut_({ deleted: true });
  }

  return jsonOut_({ error: 'Unknown action: ' + body.action });
}
