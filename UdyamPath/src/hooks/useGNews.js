import { useState, useCallback } from 'react';
import { useAppContext } from '../context/AppContext';

export default function useGNews() {
  const { state } = useAppContext();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchNews = useCallback(async (query, max = 5) => {
    setLoading(true);
    setError('');
    
    try {
      const apiKey = import.meta.env.VITE_GNEWS_API_KEY;
      if (!apiKey) throw new Error("GNews API Key missing");
      
      const endpoint = `https://gnews.io/api/v4/search?q=${encodeURIComponent(query)}+startup+India&lang=en&country=in&max=${max}&apikey=${apiKey}`;
      const res = await fetch(endpoint);
      
      if (!res.ok) throw new Error("Failed to fetch news");
      
      const data = await res.json();
      return data.articles || [];
    } catch (err) {
      console.error("GNews Error:", err);
      setError('Could not load news');
      return []; // never substitute made-up headlines
    } finally {
      setLoading(false);
    }
  }, []);

  return { fetchNews, loading, error };
}
