// Shared request checks. Only signed-in users may spend the AI keys.
export async function requireUser(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST' });
    return false;
  }
  const idToken = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (idToken) {
    const check = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.VITE_FIREBASE_API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken })
    });
    if (check.ok) return idToken;
  }
  res.status(401).json({ error: 'Please log in again' });
  return false;
}
