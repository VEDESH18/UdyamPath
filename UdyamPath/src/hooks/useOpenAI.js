import { useAppContext } from '../context/AppContext';
import { apiPost, parseJSONReply } from '../services/llm';

export default function useOpenAI() {
  const { state } = useAppContext();
  
  const generateJSON = async (promptText, temperature = 0.7, rag) => {
    const languageSuffix = `\nWrite text values in ${getLanguageName(state.language)}. Keep JSON keys and fixed option values (such as "YES", "mcq") in English. Return ONLY valid JSON without code fences or markdown.`;

    // One retry, because a model occasionally returns malformed JSON
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await apiPost('chat', { prompt: promptText + languageSuffix, temperature, json: true, rag });
        return parseJSONReply((await res.json()).text);
      } catch (err) {
        console.error('AI JSON generation error:', err);
        if (attempt === 2) throw err;
      }
    }
  };

  const streamText = async (promptText, onChunk, rag) => {
    const res = await apiPost('chat', { prompt: promptText, stream: true, rag });
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      fullText += decoder.decode(value, { stream: true });
      onChunk(fullText);
    }
    if (!fullText) throw new Error('Empty reply');
    return fullText;
  };

  return { generateJSON, streamText };
}

function getLanguageName(code) {
  switch(code) {
    case 'te': return 'Telugu (తెలుగు). Use simple everyday Telugu';
    case 'hi': return 'Hindi (हिंदी). Use simple conversational Hindi';
    case 'ta': return 'Tamil (தமிழ்). Use simple everyday Tamil';
    case 'en': 
    default: return 'clear simple English. Use Indian context';
  }
}
