const CSV_URL = process.env.SHEETS_CSV_URL;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

// Same minimal CSV parser as library.mjs — duplicated here rather than shared,
// since Netlify treats every file in this folder as its own function.
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += char;
      }
    } else {
      if (char === '"') inQuotes = true;
      else if (char === ',') { row.push(field); field = ''; }
      else if (char === '\r') { /* skip, \n handles the line break */ }
      else if (char === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else field += char;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function loadEntries() {
  const res = await fetch(CSV_URL, { redirect: 'follow' });
  if (!res.ok) throw new Error('Could not fetch the published sheet (status ' + res.status + ')');
  const text = await res.text();
  const rows = parseCSV(text);
  if (rows.length < 2) return [];
  const dataRows = rows.slice(1);
  const entries = [];
  dataRows.forEach((r, i) => {
    if (!r.some((c) => c && c.trim())) return;
    entries.push({
      row: i + 2,
      title: r[0] || '',
      linkType: r[5] || '',
      topics: (r[6] || '').split(',').map((t) => t.trim()).filter(Boolean),
      tags: (r[7] || '').split(',').map((t) => t.trim()).filter(Boolean),
      tldr: r[8] || '',
      objective: r[9] || ''
    });
  });
  return entries;
}

// Only metadata goes to the model — no Summary, no Link. Enough to judge
// relevance, not enough to invite the model to describe findings.
function buildCatalog(entries) {
  return entries
    .map((e) => {
      const topics = e.topics.join(', ') || '—';
      const tags = e.tags.join(', ') || '—';
      return `Row ${e.row}: "${e.title}"\nType: ${e.linkType || '—'} | Topics: ${topics} | Tags: ${tags}\nTL;DR: ${e.tldr || '—'}\nObjective: ${e.objective || '—'}`;
    })
    .join('\n\n');
}

function stripJsonFence(text) {
  return text.replace(/```json/gi, '').replace(/```/g, '').trim();
}

async function callGemini(systemInstruction, userInput) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured on the server');

  // Temporary diagnostic: log a masked preview so we can confirm the live
  // function is actually using the key you think it's using. Safe to leave
  // in briefly — never logs the full key.
  console.error(
    'ask: key preview:',
    apiKey.slice(0, 8) + '...' + apiKey.slice(-4) + ' (length ' + apiKey.length + ')'
  );

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userInput }] }]
      })
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error('Gemini API error ' + res.status + ': ' + errText.slice(0, 400));
  }
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('');
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!CSV_URL) return json({ error: 'SHEETS_CSV_URL is not configured on the server' }, 500);

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  const question = (body.question || '').trim();
  if (!question) return json({ error: 'Ask a question' }, 400);

  let entries;
  try {
    entries = await loadEntries();
  } catch (err) {
    console.error('ask: loadEntries failed:', err);
    return json({ error: 'Could not reach the published sheet', detail: String(err.message || err) }, 502);
  }

  if (!entries.length) {
    return json({ results: [], note: 'Your library is empty, so there is nothing to suggest yet.' });
  }

  const system = [
    'You are a research librarian. You help someone find EXISTING research in a catalog that might answer their question.',
    'You are not a knowledge creator: never state a finding as if it is new, never summarize or describe what any item found, and never answer the question yourself from outside knowledge.',
    'Only point to items from the catalog below, referenced by their row number. For each relevant item, give a short reason (under 20 words) explaining why it might be worth opening — refer to its topic, tags, or type, not its content.',
    'If nothing in the catalog is genuinely relevant, return an empty array. Do not force a match.',
    'Respond with ONLY a raw JSON array (no markdown fences, no preamble, no explanation outside the array). Each item shaped exactly like: {"row": <number>, "reason": "<short reason>"}. Return at most 6 items, most relevant first.',
    '',
    'CATALOG:',
    buildCatalog(entries)
  ].join('\n');

  try {
    const raw = await callGemini(system, question);
    let results;
    try {
      results = JSON.parse(stripJsonFence(raw));
    } catch (e) {
      console.error('ask: could not parse model output as JSON. Raw text was:', raw);
      throw new Error('Could not parse the librarian\'s response');
    }
    if (!Array.isArray(results)) results = [];
    results = results
      .filter((r) => r && typeof r.row === 'number' && typeof r.reason === 'string')
      .slice(0, 6);
    return json({ results });
  } catch (err) {
    console.error('ask: request failed:', err);
    return json({ error: 'Something went wrong reaching the librarian', detail: String(err.message || err) }, 502);
  }
};
