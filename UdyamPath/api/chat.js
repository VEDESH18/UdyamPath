import { requireUser } from '../server/http.js';
import { complete, streamComplete } from '../server/llm.js';
import { retrieveSchemes, asContext } from '../server/rag.js';
import { loadSchemes } from '../server/schemes.js';

export default async function handler(req, res) {
  try {
    const idToken = await requireUser(req, res);
    if (!idToken) return;
    const { prompt, temperature = 0.7, json = false, stream = false, rag } = req.body || {};
    if (typeof prompt !== 'string' || !prompt || prompt.length > 40000) {
      return res.status(400).json({ error: 'Invalid prompt' });
    }

    let fullPrompt = prompt;
    if (rag?.query) {
      const { results } = await retrieveSchemes({ query: String(rag.query).slice(0, 2000), stage: rag.stage, k: 3, schemes: await loadSchemes(idToken) });
      fullPrompt = `Government schemes retrieved for this founder. Mention them only where relevant, and never invent schemes, amounts or links:\n${asContext(results)}\n\n${prompt}`;
    }

    if (!stream) return res.status(200).json(await complete({ prompt: fullPrompt, temperature, json }));

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    await streamComplete({ prompt: fullPrompt, temperature }, text => res.write(text));
    res.end();
  } catch (err) {
    console.error('chat error:', err.message);
    if (res.headersSent) return res.end();
    res.status(502).json({ error: 'The AI service is unavailable' });
  }
}
