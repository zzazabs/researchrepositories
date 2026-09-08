import pdfParse from 'pdf-parse';

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const MAX_FETCH_BYTES = 15 * 1024 * 1024; // 15MB safety cap
const MAX_TEXT_CHARS = 12000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function googleSlidesId(url) {
  const m = url.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

async function fetchText(url) {
  const slidesId = googleSlidesId(url);
  const fetchUrl = slidesId
    ? `https://docs.google.com/presentation/d/${slidesId}/export/txt`
    : url;

  const res = await fetch(fetchUrl, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error('Could not fetch that link (status ' + res.status + ')');
  }
  const contentType = res.headers.get('content-type') || '';
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_FETCH_BYTES) {
    throw new Error('That file is too large to read automatically');
  }

  if (contentType.includes('pdf') || url.toLowerCase().endsWith('.pdf')) {
    const parsed = await pdfParse(buf);
    return parsed.text;
  }
  if (contentType.includes('text/html')) {
    return stripHtml(buf.toString('utf-8'));
  }
  // plain text, or Google Slides export/txt (comes back as text/plain)
  return buf.toString('utf-8');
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

function stripJsonFence(text) {
  return text.replace(/```json/gi, '').replace(/```/g, '').trim();
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { url, pastedText, titleHint } = body;
  if (!url && !pastedText) {
    return json({ error: 'Provide a link or pasted text' }, 400);
  }

  let text = '';
  try {
    if (pastedText && pastedText.trim()) {
      text = pastedText.trim();
    } else {
      text = await fetchText(url);
    }
  } catch (err) {
    return json({
      error: "Couldn't automatically read that link. This can happen with private Google Slides links, or pages that need a login. Try pasting the text instead.",
      detail: String(err.message || err)
    }, 422);
  }

  if (!text || text.length < 20) {
    return json({
      error: "That link didn't return readable text. Try pasting the text instead."
    }, 422);
  }

  text = text.slice(0, MAX_TEXT_CHARS);

  const system = "You catalog research documents for a personal research library. Given extracted text from a report or slide deck, respond with ONLY a raw JSON object (no markdown fences, no preamble) with exactly these keys: \"tldr\" (one sentence, under 25 words), \"objective\" (one sentence describing the research goal), \"summary\" (3-5 sentences on approach and key findings), \"tags\" (array of 4-8 short lowercase topic tags, no punctuation).";
  const userMsg = 'Document title: ' + (titleHint || 'untitled') + '\n\nExtracted text:\n' + text;

  try {
    const raw = await callGemini(system, userMsg);
    const parsed = JSON.parse(stripJsonFence(raw));
    return json({
      tldr: parsed.tldr || '',
      objective: parsed.objective || '',
      summary: parsed.summary || '',
      tags: Array.isArray(parsed.tags) ? parsed.tags : []
    });
  } catch (err) {
    return json({ error: "Read the text but couldn't summarize it automatically. You can fill the fields in by hand.", detail: String(err.message || err) }, 502);
  }
};
