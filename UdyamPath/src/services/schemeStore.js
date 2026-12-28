import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';

export const getSchemeEdits = async () =>
  (await getDocs(collection(db, 'schemes'))).docs.map(d => ({ ...d.data(), id: d.id }));

// The database rules reject this for anyone who is not a founder
export const saveScheme = ({ id, ...data }) => setDoc(doc(db, 'schemes', id), data, { merge: true });
