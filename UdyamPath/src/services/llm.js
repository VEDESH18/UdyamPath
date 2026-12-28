// Calls the app's own backend. API keys stay on the server.
import { auth } from '../utils/firebase';

export async function apiPost(path, body) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  return res;
}

export function parseJSONReply(raw) {
  const match = raw?.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI reply contained no JSON');
  return JSON.parse(match[0]);
}
