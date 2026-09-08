const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const WEBAPP_URL = process.env.SHEETS_WEBAPP_URL;
const TOKEN = process.env.SHEETS_TOKEN || '';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

async function getEntries() {
  const url = new URL(WEBAPP_URL);
  url.searchParams.set('token', TOKEN);
  const res = await fetch(url.toString(), { redirect: 'follow' });
  const data = await res.json();
  return data.entries || [];
}

function buildContext(entries, question) {
  const q = (question || '').toLowerCase();
  const qWords = q.split(/\W+/).filter(Boolean);
  const scored = entries
    .map((e) => {
      const hay = [e.title, (e.tags || []).join(' '), e.tldr, e.objective].join(' ').toLowerCase();
      const score = qWords.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
      return { e, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored
    .map(({ e }, i) => {
      return `[Doc ${i + 1}] Title: ${e.title}\nTags: ${(e.tags || []).join(', ')}\nTL;DR: ${e.tldr}\nObjective: ${e.objective}\nSummary: ${e.summary}`;
    })
    .join('\n\n---\n\n')
    .slice(0, 14000);
}

async function callGemini(systemInstruction, userText) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured on the server');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }]
      })
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error('Gemini API error ' + res.status + ': ' + errText.slice(0, 300));
  }
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('');
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const question = (body.question || '').trim();
  if (!question) return json({ error: 'Ask a question' }, 400);

  if (!WEBAPP_URL) {
    return json({ error: 'SHEETS_WEBAPP_URL is not configured on the server' }, 500);
  }

  const entries = await getEntries();

  if (!entries.length) {
    return json({ answer: "Your library is empty right now, so there's nothing to search yet. Add a few entries first." });
  }

  const context = buildContext(entries, question);
  const system = "You are a research librarian for a personal research library called Stacks. Answer the user's question using only the documents provided below as context. Reference documents by their title when relevant. If nothing in the library answers the question, say so plainly and don't invent findings.\n\nLIBRARY CONTENTS:\n" + context;

  try {
    const answer = await callGemini(system, question);
    return json({ answer: answer || "I couldn't find anything relevant." });
  } catch (err) {
    return json({ error: 'Something went wrong reaching Gemini.', detail: String(err.message || err) }, 502);
  }
};
