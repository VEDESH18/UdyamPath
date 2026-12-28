import { requireUser } from '../server/http.js';
import { complete } from '../server/llm.js';

const cache = new Map(); // a YouTube search costs a lot of daily quota, so reuse results
const CACHE_MS = 6 * 60 * 60 * 1000;

const decode = t => t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export default async function handler(req, res) {
  try {
    if (!(await requireUser(req, res))) return;
    const { idea, stage = 'Idea' } = req.body || {};
    if (typeof idea !== 'string' || !idea) return res.status(400).json({ error: 'Missing idea' });

    const key = process.env.YOUTUBE_API_KEY || process.env.VITE_YOUTUBE_API_KEY;
    if (!key || /^your/i.test(key)) return res.status(200).json({ videos: [] });

    const cacheKey = `${stage}|${idea}`;
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_MS) return res.status(200).json({ videos: hit.videos });

    // Short sector phrases work far better on YouTube than a description of the idea
    let query = `${idea.split(/\s+/).slice(0, 4).join(' ')} startup India`;
    try {
      const { text } = await complete({
        temperature: 0.2,
        prompt: `Startup idea: "${idea.slice(0, 1000)}" (stage: ${String(stage).slice(0, 20)}). Write a YouTube search query of 3 to 5 words made of its industry and audience plus the word "startup", for example "rural education startup India" or "agritech startup India". Reply with the query only.`
      });
      query = text.trim().split('\n')[0].replace(/["']/g, '').slice(0, 100);
    } catch (err) {
      console.warn('Could not write a search query:', err.message);
    }

    const params = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '6', q: query, regionCode: 'IN', relevanceLanguage: 'en', videoDuration: 'medium', safeSearch: 'strict', key });
    const reply = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, { signal: AbortSignal.timeout(10000) });
    if (!reply.ok) throw new Error(`YouTube ${reply.status}`);
    const videos = ((await reply.json()).items || []).map(v => ({
      id: v.id.videoId,
      title: decode(v.snippet.title),
      channel: decode(v.snippet.channelTitle),
      thumbnail: v.snippet.thumbnails?.medium?.url
    }));

    if (cache.size > 200) cache.clear();
    cache.set(cacheKey, { at: Date.now(), videos });
    res.status(200).json({ videos });
  } catch (err) {
    console.error('videos error:', err.message);
    res.status(502).json({ error: 'Could not load videos' });
  }
}
