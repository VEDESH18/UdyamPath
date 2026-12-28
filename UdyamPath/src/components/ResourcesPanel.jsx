import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { X, Youtube, Newspaper, Building2, ExternalLink, RefreshCw } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import useGNews from '../hooks/useGNews';
import useOpenAI from '../hooks/useOpenAI';
import { apiPost } from '../services/llm';
import { mergeSchemes } from '../../server/schemes';
import { getSchemeEdits } from '../services/schemeStore';

// Shown until the backend returns the best matches for the founder's idea
const toCard = s => ({
  name: s.name,
  whatItOffers: s.offers,
  eligibility: s.eligibility,
  applyLink: s.link,
  why: s.why,
  verified: s.verified
});
const STATIC_SCHEMES = mergeSchemes().slice(0, 4).map(toCard);

const VIDEO_TOPICS = [
  { title: '"Zero to One" — How Indian founders found product-market fit', keyword: 'indian startup product market fit 2024' },
  { title: 'Building an MVP for ₹0 — Jugaad Framework', keyword: 'build MVP zero budget india startup' },
  { title: 'How to Pitch to Indian VCs and Angel Investors', keyword: 'how to pitch indian investors startup' },
  { title: 'Registering Your Startup — Pvt Ltd vs LLP vs OPC', keyword: 'startup registration india pvt ltd llp' },
  { title: 'PM Startup India Schemes Explained in 10 Minutes', keyword: 'startup india government schemes explained 2024' },
];

// inline: rendered as a column in the page. Otherwise: a floating button that opens a drawer.
export default function ResourcesPanel({ inline = false }) {
  const { state } = useAppContext();
  const { pathname } = useLocation();
  const { fetchNews } = useGNews();
  const { generateJSON } = useOpenAI();

  const [drawerOpen, setIsOpen] = useState(false);
  const isOpen = inline || drawerOpen;
  const [activeTab, setActiveTab] = useState('schemes');

  const [news, setNews] = useState([]);
  const [loadingNews, setLoadingNews] = useState(false);

  const [schemes, setSchemes] = useState(STATIC_SCHEMES); // default to static
  const [loadingSchemes, setLoadingSchemes] = useState(false);
  const [schemesPersonalized, setSchemesPersonalized] = useState(false);

  const [videos, setVideos] = useState([]);
  const videosRequested = useRef(false);

  // The founder's latest list, shown until the personalised matches arrive
  useEffect(() => {
    if (!isOpen) return;
    getSchemeEdits()
      .then(edits => setSchemes(current => (current === STATIC_SCHEMES ? mergeSchemes(edits).slice(0, 4).map(toCard) : current)))
      .catch(err => console.warn('Could not read scheme edits', err));
  }, [isOpen]);

  const loadVideos = async () => {
    if (videosRequested.current || !state.idea) return;
    videosRequested.current = true;
    try {
      const res = await apiPost('videos', { idea: state.idea, stage: state.user?.stage });
      setVideos((await res.json()).videos || []);
    } catch (err) {
      console.warn('Could not load videos', err);
      videosRequested.current = false;
    }
  };

  // Load News (lazy on tab open)
  const loadNews = useCallback(async () => {
    if (news.length > 0 || loadingNews || !state.idea) return;
    setLoadingNews(true);
    try {
      // 1. Extract highly relevant industry keyword
      let term = state.idea.split(' ').slice(0, 2).join(' '); // Safe fallback
      const prompt = `Convert this startup idea: "${state.idea}" into a single highly relevant 1-2 word industry keyword (like "Agritech", "EdTech", "Fintech", "Healthtech", "D2C", "SaaS", etc) that is optimal for querying business news APIs. Return JSON: { "keyword": "..." }`;
      
      try {
        const aiResponse = await generateJSON(prompt, 0.5);
        if (aiResponse && aiResponse.keyword) {
          term = aiResponse.keyword;
        }
      } catch (e) {
        console.warn('AI keyword extraction failed, using fallback:', term);
      }

      // 2. Fetch news
      const articles = await fetchNews(term, 8);
      if (articles.length > 0) setNews(articles);
    } catch (e) {
      console.warn('News load failed', e);
    } finally {
      setLoadingNews(false);
    }
  }, [news.length, loadingNews, state.idea, fetchNews, generateJSON]);

  // Personalize schemes via OpenAI (wraps array in object for json_object mode)
  const loadPersonalizedSchemes = useCallback(async () => {
    if (schemesPersonalized || loadingSchemes || !state.idea) return;
    setLoadingSchemes(true);
    try {
      const res = await apiPost('schemes', {
        idea: state.idea,
        stage: state.user?.stage,
        language: { hi: 'Hindi', te: 'Telugu', ta: 'Tamil' }[state.language] || 'English'
      });
      const { schemes: matches } = await res.json();
      if (matches?.length) {
        setSchemes(matches.map(toCard));
        setSchemesPersonalized(true);
      }
    } catch (err) {
      console.warn('Personalized schemes failed, using static', err);
      // Keep static fallback already set
    } finally {
      setLoadingSchemes(false);
    }
  }, [schemesPersonalized, loadingSchemes, state.idea, state.user, state.language]);

  useEffect(() => {
    if (isOpen && activeTab === 'news') loadNews();
    if (isOpen && activeTab === 'schemes') loadPersonalizedSchemes();
    if (isOpen && activeTab === 'videos') loadVideos();
  }, [isOpen, activeTab]); // eslint-disable-line

  // The dashboard shows the hub inline, so no floating copy there
  if (!state.user || (!inline && pathname === '/dashboard')) return null;

  const panel = (
    <>
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-white/10 bg-navy flex-shrink-0">
                <div>
                  <h2 className="text-lg font-poppins font-bold text-white flex items-center gap-2">
                    <span className="text-xl">🚀</span> Founder Hub
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    {schemesPersonalized ? `Curated for: ${state.idea?.slice(0, 40)}...` : 'Your resource centre'}
                  </p>
                </div>
                {!inline && (
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-muted hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
                )}
              </div>

              {/* Tabs */}
              <div className="flex border-b border-white/10 bg-navy/50 flex-shrink-0">
                {[
                  { id: 'schemes', label: 'Schemes', icon: Building2 },
                  { id: 'news', label: 'Live News', icon: Newspaper },
                  { id: 'videos', label: 'Videos', icon: Youtube },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id)}
                    className={`flex-1 py-3.5 text-xs font-bold flex flex-col items-center gap-1 border-b-2 transition-colors ${
                      activeTab === id ? 'border-saffron text-saffron' : 'border-transparent text-muted hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-5 bg-navy custom-scrollbar">

                {/* SCHEMES TAB */}
                {activeTab === 'schemes' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-muted">
                        {schemesPersonalized ? '✨ AI-matched to your idea' : '📋 Top govt schemes for founders'}
                      </p>
                      {!loadingSchemes && !schemesPersonalized && state.idea && (
                        <button
                          onClick={() => { setSchemesPersonalized(false); loadPersonalizedSchemes(); }}
                          className="text-xs text-saffron flex items-center gap-1 hover:text-white transition-colors"
                        >
                          <RefreshCw className="w-3 h-3" /> Personalize
                        </button>
                      )}
                    </div>

                    {loadingSchemes && (
                      <div className="space-y-3 animate-pulse">
                        {[1, 2, 3, 4].map(i => <div key={i} className="h-28 bg-surface/50 rounded-xl" />)}
                      </div>
                    )}

                    {!loadingSchemes && schemes.map((scheme, i) => (
                      <div key={i} className="bg-surface rounded-xl p-4 border border-white/10 hover:border-saffron/50 transition-all group">
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-bold text-white text-sm leading-tight flex-1 pr-2">{scheme.name}</h3>
                          <Building2 className="w-4 h-4 text-saffron/50 flex-shrink-0 mt-0.5" />
                        </div>
                        <p className="text-xs text-muted mb-2 leading-relaxed border-l-2 border-saffron/30 pl-2">{scheme.whatItOffers}</p>
                        <p className="text-[11px] text-white/40 mb-3 bg-navy/50 px-2 py-1.5 rounded leading-relaxed">
                          <span className="text-saffron font-bold">Eligibility:</span> {scheme.eligibility}
                        </p>
                        {scheme.why && <p className="text-xs text-white mb-3 leading-relaxed">{scheme.why}</p>}
                        {!scheme.verified && <p className="text-[11px] text-yellow-500 mb-2">Check current amounts and eligibility on the official page.</p>}
                        <a
                          href={scheme.applyLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-navy bg-saffron hover:bg-saffron/80 px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 w-full justify-center"
                        >
                          Apply Now <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}

                {/* NEWS TAB */}
                {activeTab === 'news' && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted mb-3">Live headlines from the Indian startup ecosystem</p>
                    {loadingNews && (
                      <div className="space-y-3 animate-pulse">
                        {[1, 2, 3].map(i => <div key={i} className="h-24 bg-surface/50 rounded-xl" />)}
                      </div>
                    )}
                    {!loadingNews && news.length === 0 && (
                      <div className="text-center py-10 text-muted">
                        <Newspaper className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No news could be loaded for your industry right now.</p>
                      </div>
                    )}
                    {news.map((n, i) => (
                      <a
                        key={i}
                        href={n.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block bg-surface rounded-xl p-4 border border-white/10 hover:border-saffron/50 transition-all group"
                      >
                        <h3 className="font-bold text-white text-sm mb-2 leading-snug group-hover:text-saffron transition-colors">{n.title}</h3>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-saffron bg-saffron/10 px-2 py-0.5 rounded">{n.source?.name || 'News'}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-muted group-hover:text-saffron transition-colors" />
                        </div>
                      </a>
                    ))}
                  </div>
                )}

                {/* VIDEOS TAB */}
                {activeTab === 'videos' && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted mb-3">Curated startup education for Indian founders</p>
                    {videos.map(v => (
                      <a
                        key={v.id}
                        href={`https://www.youtube.com/watch?v=${v.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block bg-surface rounded-xl overflow-hidden border border-white/10 hover:border-red-500/50 transition-all"
                      >
                        <img src={v.thumbnail} alt="" loading="lazy" className="w-full aspect-video object-cover" />
                        <div className="p-3">
                          <p className="font-bold text-white text-xs leading-snug mb-1 line-clamp-2">{v.title}</p>
                          <p className="text-[10px] text-muted truncate">{v.channel}</p>
                        </div>
                      </a>
                    ))}
                    {videos.length === 0 && VIDEO_TOPICS.map((v, i) => (
                      <a
                        key={i}
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(v.keyword)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 bg-surface rounded-xl p-3 border border-white/10 hover:border-red-500/50 hover:bg-red-500/5 transition-all group"
                      >
                        <div className="w-16 h-12 bg-navy rounded-lg flex items-center justify-center border border-white/5 relative overflow-hidden flex-shrink-0">
                          <div className="absolute inset-0 bg-red-600/20 group-hover:bg-red-600/40 transition-colors" />
                          <Youtube className="w-5 h-5 text-red-500 relative z-10" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-white text-xs leading-snug mb-0.5 group-hover:text-red-400 transition-colors line-clamp-2">{v.title}</p>
                          <p className="text-[10px] text-muted font-mono truncate">{v.keyword}</p>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

              </div>
    </>
  );

  if (inline) {
    return (
      <aside className="glass-card overflow-hidden flex flex-col h-[36rem] lg:h-[calc(100vh-12rem)] lg:sticky lg:top-24">
        {panel}
      </aside>
    );
  }

  return (
    <>
      {/* Trigger button — bottom-left to avoid conflict with AI Coach (bottom-right) */}
      {!isOpen && state.idea && (
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1, type: 'spring' }}
          onClick={() => setIsOpen(true)}
          className="fixed bottom-8 left-8 z-40 bg-surface border-2 border-saffron/50 text-white pl-4 pr-5 py-3.5 rounded-full shadow-[0_0_25px_rgba(255,107,53,0.3)] hover:scale-105 hover:border-saffron hover:shadow-[0_0_35px_rgba(255,107,53,0.5)] transition-all font-bold flex items-center gap-2.5 group"
        >
          <span className="text-xl">🚀</span>
          <span className="text-sm">Founder Hub</span>
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-navy/60 backdrop-blur-sm z-50"
            />

            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 220 }}
              className="fixed right-0 top-0 h-full w-full sm:w-[480px] bg-surface border-l border-white/10 shadow-2xl z-50 flex flex-col"
            >
              {panel}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}