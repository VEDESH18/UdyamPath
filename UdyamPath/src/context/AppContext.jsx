import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { auth, getUserDoc, syncUserState } from '../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const AppContext = createContext();

// Longest the app waits for the cloud copy before showing the page
const CLOUD_TIMEOUT_MS = 2500;

const initialModuleProgressEntry = {
  attempts: 0,
  lastScore: 0,
  lastDifficulty: 'beginner',
  scenariosUsed: [],
  completedAt: [],
  answerHistory: [],
  masteryLevel: 0
};

const defaultInitialState = {
  user: null, // this is the profile user details { name, age... } (NOT the firebase auth obj)
  idea: '',
  language: 'en',
  validationReport: null,
  moduleProgress: {},
  currentModule: null,
  currentAnswers: [],
  report: null,
  learningPath: [],
  continuousInsights: [],
  streak: 0,
  lastActiveDate: null
};

// Counts today's visit: +1 the day after the last one, restarting at 1 after a gap
function countVisit(saved) {
  const now = new Date();
  const last = saved.lastActiveDate ? new Date(saved.lastActiveDate) : null;
  const days = last ? Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(last).setHours(0, 0, 0, 0)) / 86400000) : null;
  const streak = days === 0 ? saved.streak || 1 : days === 1 ? (saved.streak || 0) + 1 : 1;
  return { ...saved, streak, lastActiveDate: now.toISOString() };
}

export const AppProvider = ({ children }) => {
  // 1. Firebase Auth State
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // 2. Application State (hydrated from localStorage OR Firebase)
  const [state, setState] = useState(() => {
    const saved = localStorage.getItem('udyampath_state');
    if (saved) {
      try {
        return countVisit(JSON.parse(saved));
      } catch (e) {
        console.error("Error parsing state", e);
      }
    }
    return {
      ...defaultInitialState,
      lastActiveDate: new Date().toISOString(),
      streak: 1
    };
  });

  // Track if initial load is done to prevent overwriting cloud data immediately with empty local data
  const [initialHydrationDone, setInitialHydrationDone] = useState(false);

  // Cloud writes stay off until the cloud copy was read, so it can't be overwritten blindly
  const cloudReady = useRef(false);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true); // Always block routing while checking/hydrating
      setAuthUser(user);
      if (user) {
        // User logged in, fetch their state from Firestore to overwrite local cache
        cloudReady.current = false;
        let timedOut = false;
        const load = getUserDoc(user.uid)
          .then(cloudData => {
            cloudReady.current = true;
            if (cloudData) {
              // A late reply must not replace what the user entered meanwhile
              setState(prev => (timedOut && prev.idea ? prev : countVisit({ ...prev, ...cloudData })));
            }
          })
          .catch(dbError => console.error("Firestore DB missing or blocked. Using local data:", dbError));
        await Promise.race([load, new Promise(resolve => setTimeout(resolve, CLOUD_TIMEOUT_MS))]);
        timedOut = true;
      } else {
        // Logged out, clear state
        setState(prev => ({
          ...defaultInitialState,
          lastActiveDate: new Date().toISOString(),
          streak: 1
        }));
        localStorage.removeItem('udyampath_state');
      }
      setInitialHydrationDone(true);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Sync to local storage & Firebase on state change
  useEffect(() => {
    // Only save if we have finished evaluating the initial cloud load!
    if (!initialHydrationDone) return;
    
    // Always save to fast local cache
    localStorage.setItem('udyampath_state', JSON.stringify(state));

    // If logged in, sync core persistence fields to Firebase
    if (authUser && cloudReady.current) {
      // Throttle/debounce could be implemented here, but we'll run it async for now
      syncUserState(authUser.uid, state).catch(e => console.error("Cloud sync failed:", e));
    }
  }, [state, authUser, initialHydrationDone]);

  const updateState = (updates) => {
    setState((prev) => ({ ...prev, ...updates }));
  };

  const updateUser = (userData) => {
    updateState({ user: { ...state.user, ...userData } });
  };

  const updateModuleProgress = (moduleName, updates) => {
    setState((prev) => {
      const currentProgress = prev.moduleProgress[moduleName] || { ...initialModuleProgressEntry };
      return {
        ...prev,
        moduleProgress: {
          ...prev.moduleProgress,
          [moduleName]: { ...currentProgress, ...updates }
        }
      };
    });
  };

  const resetState = () => {
    setState({
      ...defaultInitialState,
      lastActiveDate: new Date().toISOString(),
      streak: 1
    });
    localStorage.removeItem('udyampath_state');
  };

  return (
    <AppContext.Provider value={{ state, authUser, authLoading, updateState, updateUser, updateModuleProgress, resetState }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
