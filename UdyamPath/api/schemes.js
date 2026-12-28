import { requireUser } from '../server/http.js';
import { complete } from '../server/llm.js';
import { retrieveSchemes, asContext } from '../server/rag.js';
import { loadSchemes } from '../server/schemes.js';

export default async function handler(req, res) {
  try {
    const idToken = await requireUser(req, res);
    if (!idToken) return;
    const { idea, stage, language = 'English' } = req.body || {};
    if (typeof idea !== 'string' || !idea) return res.status(400).json({ error: 'Missing idea' });

    const { results, method } = await retrieveSchemes({ query: idea.slice(0, 2000), stage, k: 4, schemes: await loadSchemes(idToken) });

    // The model only explains the fit; names, amounts and links come from the knowledge base
    let reasons = {};
    try {
      const { text } = await complete({
        json: true,
        temperature: 0.3,
        prompt: `Founder idea: "${idea.slice(0, 2000)}" (stage: ${stage || 'Idea'}).\nSchemes:\n${asContext(results)}\n\nFor each scheme write one sentence in ${String(language).slice(0, 30)} on how it fits this idea, or say plainly that the fit is weak. Return only JSON keyed by these ids: ${results.map(r => r.id).join(', ')}.`
      });
      reasons = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);
    } catch (err) {
      console.warn('Could not explain scheme fit:', err.message);
    }

    res.status(200).json({ method, schemes: results.map(s => ({ ...s, why: reasons[s.id] || '' })) });
  } catch (err) {
    console.error('schemes error:', err.message);
    res.status(502).json({ error: 'Could not load schemes' });
  }
}
