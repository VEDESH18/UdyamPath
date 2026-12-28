import { requireUser } from '../server/http.js';
import { sarvamKey } from '../server/llm.js';

export default async function handler(req, res) {
  try {
    if (!(await requireUser(req, res))) return;
    const { text, languageCode = 'en-IN' } = req.body || {};
    if (typeof text !== 'string' || !text) return res.status(400).json({ error: 'Missing text' });

    const reply = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-subscription-key': sarvamKey() },
      body: JSON.stringify({ text: text.slice(0, 2500), model: 'bulbul:v3', target_language_code: languageCode, speaker: 'priya', pace: 1.0 })
    });
    if (!reply.ok) throw new Error(await reply.text());
    res.status(200).json({ audio: (await reply.json()).audios?.[0] || null });
  } catch (err) {
    console.error('tts error:', err.message);
    res.status(502).json({ error: 'Voice is unavailable' });
  }
}
