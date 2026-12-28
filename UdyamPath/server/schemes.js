// Built-in schemes plus the founder's edits. Edits with the same id replace the built-in entry.
import { SCHEMES } from './knowledge.js';

const STAGES = ['Idea', 'Validation', 'MVP', 'Growth'];

export function mergeSchemes(edits = []) {
  const byId = new Map(SCHEMES.map(s => [s.id, s]));
  for (const edit of edits) byId.set(edit.id, { ...byId.get(edit.id), ...edit });
  return [...byId.values()]
    .filter(s => s.active !== false && s.name && /^https:\/\//i.test(s.link || ''))
    .map(s => ({
      ...s,
      offers: s.offers || '',
      eligibility: s.eligibility || '',
      sectors: s.sectors || '',
      stages: (s.stages || []).filter(x => STAGES.includes(x))
    }));
}

const value = v => v.stringValue ?? v.booleanValue ?? (v.arrayValue ? (v.arrayValue.values || []).map(value) : null);

// Reads the edits as the signed-in user, so the database rules still apply
export async function loadSchemes(idToken) {
  try {
    const project = process.env.VITE_FIREBASE_PROJECT_ID;
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/schemes?pageSize=300`, {
      headers: { Authorization: `Bearer ${idToken}` }, signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const { documents = [] } = await res.json();
    return mergeSchemes(documents.map(d => ({
      ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, value(v)])),
      id: d.name.split('/').pop()
    })));
  } catch (err) {
    console.warn('Could not read scheme edits, using the built-in list:', err.message);
    return mergeSchemes();
  }
}
