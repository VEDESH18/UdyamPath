import { useCallback } from 'react';
import { useAppContext } from '../context/AppContext';
import { apiPost } from '../services/llm';

export default function useSarvam() {
  const { state } = useAppContext();

  const getTargetLanguageCode = (code) => {
    switch(code) {
      case 'hi': return 'hi-IN';
      case 'te': return 'te-IN';
      case 'ta': return 'ta-IN';
      case 'en': 
      default: return 'en-IN';
    }
  };

  const synthesizeSpeech = useCallback(async (text) => {
    try {
      const res = await apiPost('tts', { text, languageCode: getTargetLanguageCode(state.language) });
      const { audio } = await res.json();
      return audio ? `data:audio/wav;base64,${audio}` : null;
    } catch (err) {
      console.error("Sarvam TTS error:", err);
      return null; // Silent fallback
    }
  }, [state.language]);

  return { synthesizeSpeech, generateSpeech: synthesizeSpeech };
}
