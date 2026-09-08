const WEBAPP_URL = process.env.SHEETS_WEBAPP_URL;
const TOKEN = process.env.SHEETS_TOKEN || '';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

async function callSheetGet() {
  const url = new URL(WEBAPP_URL);
  url.searchParams.set('token', TOKEN);
  const res = await fetch(url.toString(), { redirect: 'follow' });
  return res.json();
}

async function callSheetPost(payload) {
  const res = await fetch(WEBAPP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify({ ...payload, token: TOKEN })
  });
  return res.json();
}

const ALLOWED_FIELDS = ['title', 'link', 'linkType', 'tldr', 'objective', 'summary', 'tags', 'contributor'];

function pickFields(src) {
  const out = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in src) out[key] = src[key];
  }
  return out;
}

export default async (req) => {
  if (!WEBAPP_URL) {
    return json({ error: 'SHEETS_WEBAPP_URL is not configured on the server' }, 500);
  }

  try {
    if (req.method === 'GET') {
      const data = await callSheetGet();
      if (data.error) return json({ error: data.error }, 401);
      return json(data);
    }

    if (req.method === 'POST') {
      let body;
      try {
        body = await req.json();
      } catch (e) {
        return json({ error: 'Invalid JSON body' }, 400);
      }
      if (!body.title || typeof body.title !== 'string') {
        return json({ error: 'A title is required' }, 400);
      }
      const entry = pickFields(body);
      entry.tags = Array.isArray(body.tags) ? body.tags.slice(0, 12) : [];
      const data = await callSheetPost({ action: 'create', entry });
      if (data.error) return json({ error: data.error }, 502);
      return json(data, 201);
    }

    if (req.method === 'PATCH') {
      let body;
      try {
        body = await req.json();
      } catch (e) {
        return json({ error: 'Invalid JSON body' }, 400);
      }
      const { row, ...updates } = body;
      if (!row) return json({ error: 'Missing row' }, 400);
      const entry = pickFields(updates);
      const data = await callSheetPost({ action: 'update', row, entry });
      if (data.error) return json({ error: data.error }, 502);
      return json(data);
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url);
      const row = Number(url.searchParams.get('row'));
      if (!row) return json({ error: 'Missing row' }, 400);
      const data = await callSheetPost({ action: 'delete', row });
      if (data.error) return json({ error: data.error }, 502);
      return json(data);
    }

    return json({ error: 'Method not allowed' }, 405);
  } catch (err) {
    return json({ error: 'Could not reach the Google Sheet', detail: String(err.message || err) }, 502);
  }
};
