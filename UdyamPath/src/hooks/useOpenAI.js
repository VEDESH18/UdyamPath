import { useAppContext } from '../context/AppContext';
import { chatCompletion, parseJSONReply } from '../services/llm';

export default function useOpenAI() {
  const { state } = useAppContext();
  
  const generateJSON = async (promptText, temperature = 0.7) => {
    const languageSuffix = `\nWrite text values in ${getLanguageName(state.language)}. Keep JSON keys and fixed option values (such as "YES", "mcq") in English. Return ONLY valid JSON without code fences or markdown.`;

    // One retry, because a model occasionally returns malformed JSON
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await chatCompletion({
          openAIModel: 'gpt-4o-mini',
          messages: [{ role: 'user', content: promptText + languageSuffix }],
          temperature,
          json: true
        });
        const data = await res.json();
        return parseJSONReply(data.choices[0].message.content);
      } catch (err) {
        console.error('AI JSON generation error:', err);
        if (attempt === 2) throw err;
      }
    }
  };

  const streamText = async (promptText, onChunk) => {
    const res = await chatCompletion({
      openAIModel: 'gpt-4o',
      messages: [{ role: 'user', content: promptText }],
      temperature: 0.7,
      stream: true
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep the unfinished line for the next chunk

      for (const line of lines) {
        if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
        try {
          const content = JSON.parse(line.slice(5)).choices[0]?.delta?.content || '';
          if (!content) continue;
          fullText += content;
          onChunk(fullText);
        } catch (e) {
          console.warn('Skipped unreadable stream line', e);
        }
      }
    }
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
