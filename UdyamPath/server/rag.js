// Retrieval: rank schemes against the founder's idea and stage.
// Uses Gemini embeddings when a Gemini key is set, otherwise keyword scoring.
import { mergeSchemes } from './schemes.js';
import { geminiKey, geminiEmbed } from './llm.js';

const vectorCache = new Map(); // by scheme text, so an edited scheme is embedded again

const docText = s => `${s.name}. ${s.offers} ${s.eligibility} Sectors: ${s.sectors}. Stages: ${s.stages.join(', ')}.`;
const words = t => (t.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || []).filter(w => !STOP.has(w));
const STOP = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'startup', 'platform', 'india', 'indian', 'app', 'using', 'check', 'official', 'page']);

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na * nb) || 1);
}

function keywordScores(query, schemes) {
  const q = [...new Set(words(query))];
  const docs = schemes.map(s => words(docText(s)));
  return docs.map(doc => q.reduce((sum, w) => {
    const df = docs.filter(d => d.includes(w)).length;
    return doc.includes(w) ? sum + Math.log(1 + docs.length / df) : sum;
  }, 0) / 10);
}

async function embeddingScores(query, schemes) {
  const texts = schemes.map(s => `title: ${s.name} | text: ${docText(s)}`);
  const missing = texts.filter(t => !vectorCache.has(t));
  // The embedding API takes at most 100 texts per request
  for (let i = 0; i < missing.length; i += 100) {
    const batch = missing.slice(i, i + 100);
    (await geminiEmbed(batch)).forEach((v, j) => vectorCache.set(batch[j], v));
  }
  const [q] = await geminiEmbed([`task: search result | query: ${query}`]);
  return texts.map(t => cosine(q, vectorCache.get(t)));
}

export async function retrieveSchemes({ query = '', stage, k = 4, schemes = mergeSchemes() }) {
  let scores, method = 'keyword';
  if (geminiKey()) {
    try {
      scores = await embeddingScores(query, schemes);
      method = 'embedding';
    } catch (err) {
      console.warn('Embedding search failed, using keywords:', err.message);
    }
  }
  scores ??= keywordScores(query, schemes);

  // Embedding similarities sit close together, so their stage bonus must be small
  const stageBoost = method === 'embedding' ? 0.02 : 0.15;
  const results = schemes
    .map((s, i) => ({ ...s, score: scores[i] + (s.stages.includes(stage) ? stageBoost : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
  return { results, method };
}

export const asContext = schemes => schemes.map(s =>
  `- ${s.name}: ${s.offers} Eligibility: ${s.eligibility} Link: ${s.link}${s.verified ? '' : ' (details not verified)'}`
).join('\n');
