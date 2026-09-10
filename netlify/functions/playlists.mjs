import { getStore } from '@netlify/blobs';

const STORE_NAME = 'stacks';
const KEY = 'playlists';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function uid() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export default async (req) => {
  const store = getStore(STORE_NAME);

  if (req.method === 'GET') {
    const playlists = (await store.get(KEY, { type: 'json' })) || [];
    return json({ playlists });
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return json({ error: 'Invalid JSON body' }, 400);
    }
    const name = (body.name || '').trim();
    if (!name) return json({ error: 'A playlist name is required' }, 400);

    const playlists = (await store.get(KEY, { type: 'json' })) || [];
    const playlist = { id: uid(), name, rows: [], createdAt: new Date().toISOString() };
    playlists.unshift(playlist);
    await store.setJSON(KEY, playlists);
    return json({ playlist }, 201);
  }

  if (req.method === 'PATCH') {
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return json({ error: 'Invalid JSON body' }, 400);
    }
    const { id, action, name, row } = body;
    if (!id) return json({ error: 'Missing id' }, 400);

    const playlists = (await store.get(KEY, { type: 'json' })) || [];
    const idx = playlists.findIndex((p) => p.id === id);
    if (idx === -1) return json({ error: 'Playlist not found' }, 404);

    const playlist = playlists[idx];

    if (action === 'rename') {
      const newName = (name || '').trim();
      if (!newName) return json({ error: 'A playlist name is required' }, 400);
      playlist.name = newName;
    } else if (action === 'addRow') {
      if (typeof row !== 'number') return json({ error: 'Missing row' }, 400);
      if (!playlist.rows.includes(row)) playlist.rows.push(row);
    } else if (action === 'removeRow') {
      if (typeof row !== 'number') return json({ error: 'Missing row' }, 400);
      playlist.rows = playlist.rows.filter((r) => r !== row);
    } else {
      return json({ error: 'Unknown action' }, 400);
    }

    playlists[idx] = playlist;
    await store.setJSON(KEY, playlists);
    return json({ playlist });
  }

  if (req.method === 'DELETE') {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return json({ error: 'Missing id' }, 400);
    const playlists = (await store.get(KEY, { type: 'json' })) || [];
    const next = playlists.filter((p) => p.id !== id);
    await store.setJSON(KEY, next);
    return json({ deleted: playlists.length !== next.length });
  }

  return json({ error: 'Method not allowed' }, 405);
};
