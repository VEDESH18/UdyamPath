import { requireUser } from '../server/http.js';
import { sarvamKey } from '../server/llm.js';

// Speech to text. Expects a short (under 30s) WAV recording as base64.
export default async function handler(req, res) {
  try {
    if (!(await requireUser(req, res))) return;
    const { audio, languageCode = 'en-IN' } = req.body || {};
    if (typeof audio !== 'string' || !audio || audio.length > 2_000_000) {
      return res.status(400).json({ error: 'Invalid recording' });
    }

    const form = new FormData();
    form.append('file', new Blob([Buffer.from(audio, 'base64')], { type: 'audio/wav' }), 'speech.wav');
    form.append('model', 'saaras:v3');
    form.append('mode', 'transcribe');
    form.append('language_code', languageCode);

    const reply = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST', headers: { 'api-subscription-key': sarvamKey() }, body: form
    });
    if (!reply.ok) throw new Error(await reply.text());
    res.status(200).json({ text: (await reply.json()).transcript || '' });
  } catch (err) {
    console.error('stt error:', err.message);
    res.status(502).json({ error: 'Voice input is unavailable' });
  }
}
