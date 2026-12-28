// Chat completions with a fallback: OpenAI first, Sarvam if OpenAI is unavailable.
const OPENAI_KEY = import.meta.env.VITE_OPENAI_API_KEY;
const SARVAM_KEY = import.meta.env.VITE_SARVAM_API_KEY;

// Set after an auth failure so later calls skip the dead key
let openAIRejected = false;

export async function chatCompletion({ openAIModel, messages, temperature, json = false, stream = false }) {
  if (OPENAI_KEY && !openAIRejected) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
        body: JSON.stringify({
          model: openAIModel,
          messages,
          temperature,
          stream,
          ...(json && { response_format: { type: 'json_object' } })
        })
      });
      if (res.ok) return res;
      if (res.status === 401) openAIRejected = true;
      if (!SARVAM_KEY) throw new Error(`OpenAI API error: ${await res.text()}`);
      console.warn(`OpenAI returned ${res.status}, using Sarvam instead`);
    } catch (err) {
      if (!SARVAM_KEY) throw err;
      console.warn('OpenAI unreachable, using Sarvam instead', err);
    }
  }

  if (!SARVAM_KEY) throw new Error('No working AI key. Add VITE_OPENAI_API_KEY or VITE_SARVAM_API_KEY to .env');

  const res = await fetch('https://api.sarvam.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-subscription-key': SARVAM_KEY },
    body: JSON.stringify({
      model: 'sarvam-105b',
      messages,
      temperature,
      stream,
      max_tokens: 8000,
      reasoning_effort: null // answer directly, without spending tokens on reasoning
    })
  });
  if (!res.ok) throw new Error(`Sarvam API error: ${await res.text()}`);
  return res;
}

export function parseJSONReply(raw) {
  const match = raw?.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI reply contained no JSON');
  return JSON.parse(match[0]);
}
