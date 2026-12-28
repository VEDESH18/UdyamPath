// Model calls, server side only. Gemini first, Sarvam as the fallback.
const real = v => (v && !/^your/i.test(v) ? v : '');
export const geminiKey = () => real(process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY);
export const sarvamKey = () => real(process.env.SARVAM_API_KEY || process.env.VITE_SARVAM_API_KEY);

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models';
// Tried in order: the second covers the times the first is overloaded
const textModels = () => [...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'])];
const EMBED_MODEL = 'gemini-embedding-2';

// The time limit covers the wait for the reply to start, so a long reply is not cut off
async function post(url, headers, body, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('timed out')), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: controller.signal });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
    if (!body.stream && !url.includes('alt=sse')) {
      // Read inside the time limit, so a stalled reply is abandoned too
      return new Response(await res.arrayBuffer(), res);
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function geminiEmbed(texts) {
  const res = await post(`${GEMINI}/${EMBED_MODEL}:batchEmbedContents`, { 'x-goog-api-key': geminiKey() }, {
    requests: texts.map(text => ({ model: `models/${EMBED_MODEL}`, content: { parts: [{ text }] }, output_dimensionality: 768 }))
  });
  return (await res.json()).embeddings.map(e => e.values);
}

async function gemini({ prompt, temperature, json, stream }) {
  const method = stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, ...(json && { responseMimeType: 'application/json' }) }
  };
  let lastError;
  for (const model of textModels()) {
    try {
      return await post(`${GEMINI}/${model}:${method}`, { 'x-goog-api-key': geminiKey() }, body, 25000);
    } catch (err) {
      console.warn(`${model} failed:`, err.message);
      lastError = err;
    }
  }
  throw lastError;
}

function sarvam({ prompt, temperature, stream }) {
  return post('https://api.sarvam.ai/v1/chat/completions', { 'api-subscription-key': sarvamKey() }, {
    model: 'sarvam-105b', messages: [{ role: 'user', content: prompt }],
    temperature, stream, max_tokens: 8000, reasoning_effort: null
  });
}

const PROVIDERS = [
  { name: 'gemini', key: geminiKey, call: gemini, read: d => d.candidates?.[0]?.content?.parts?.map(p => p.text || '').join(''), delta: d => d.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') },
  { name: 'sarvam', key: sarvamKey, call: sarvam, read: d => d.choices?.[0]?.message?.content, delta: d => d.choices?.[0]?.delta?.content }
];

async function withProvider(options) {
  let lastError = new Error('No AI key configured. Set GEMINI_API_KEY or SARVAM_API_KEY.');
  for (const provider of PROVIDERS.filter(p => p.key())) {
    try {
      return { provider, res: await provider.call(options) };
    } catch (err) {
      console.warn(`${provider.name} failed:`, err.message);
      lastError = err;
    }
  }
  throw lastError;
}

export async function complete(options) {
  const { provider, res } = await withProvider(options);
  const text = provider.read(await res.json());
  if (!text) throw new Error(`${provider.name} returned an empty reply`);
  return { text, provider: provider.name };
}

// Calls onText with each new piece of the reply
export async function streamComplete(options, onText) {
  const { provider, res } = await withProvider({ ...options, stream: true });
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
      try {
        const text = provider.delta(JSON.parse(line.slice(5)));
        if (text) onText(text);
      } catch (e) {
        console.warn('Skipped unreadable stream line', e.message);
      }
    }
  }
}
