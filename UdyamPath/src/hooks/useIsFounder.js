import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { useAppContext } from '../context/AppContext';

// null while checking, then true or false
export default function useIsFounder() {
  const { authUser } = useAppContext();
  const [result, setResult] = useState({ uid: null, founder: false });

  useEffect(() => {
    if (!authUser) return;
    let cancelled = false;
    getDoc(doc(db, 'founders', authUser.uid))
      .then(snap => !cancelled && setResult({ uid: authUser.uid, founder: snap.exists() }))
      .catch(() => !cancelled && setResult({ uid: authUser.uid, founder: false }));
    return () => { cancelled = true; };
  }, [authUser]);

  if (!authUser) return false;
  return result.uid === authUser.uid ? result.founder : null;
}
