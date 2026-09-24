const CSV_URL = process.env.SHEETS_CSV_URL;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

// Minimal CSV parser: handles quoted fields, embedded commas/newlines, and "" escaped quotes.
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

export default async (req) => {
  if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
  if (!CSV_URL) return json({ error: 'SHEETS_CSV_URL is not configured on the server' }, 500);

  try {
    const res = await fetch(CSV_URL, { redirect: 'follow' });
    if (!res.ok) return json({ error: 'Could not fetch the published sheet (status ' + res.status + ')' }, 502);
    const text = await res.text();
    const rows = parseCSV(text);
    if (rows.length < 2) return json({ entries: [] });

    const dataRows = rows.slice(1); // skip header row
    const entries = [];
    dataRows.forEach((r, i) => {
      if (!r.some((c) => c && c.trim())) return; // skip blank rows
      entries.push({
        row: i + 2, // matches the sheet's actual row number, for reference
        title: r[0] || '',
        link: r[1] || '',
        linkType: r[2] || '',
        topics: (r[3] || '').split(',').map((t) => t.trim()).filter(Boolean),
        tags: (r[4] || '').split(',').map((t) => t.trim()).filter(Boolean),
        tldr: r[5] || '',
        objective: r[6] || '',
        summary: r[7] || '',
        contributor: r[8] || '',
        createdAt: r[9] || '',
        updatedAt: r[10] || '',
        writer: r[11] || '',
        publishedBy: r[12] || '',
        docDate: r[13] || ''
      });
    });
    entries.reverse(); // most recently added row shows first
    return json({ entries });
  } catch (err) {
    return json({ error: 'Could not reach the published sheet', detail: String(err.message || err) }, 502);
  }
};
