import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import useIsFounder from '../hooks/useIsFounder';
import { getSchemeEdits, saveScheme } from '../services/schemeStore';
import { SCHEMES } from '../../server/knowledge';

const STAGES = ['Idea', 'Validation', 'MVP', 'Growth'];
const EMPTY = { id: '', name: '', offers: '', eligibility: '', link: '', sectors: '', stages: [], verified: false, active: true };
const FIELD = 'w-full bg-surface border border-white/10 rounded-lg p-3 text-white text-sm focus:border-saffron outline-none';

export default function FounderSchemes() {
  const isFounder = useIsFounder();
  const [schemes, setSchemes] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const byId = new Map(SCHEMES.map(s => [s.id, s]));
      for (const edit of await getSchemeEdits()) byId.set(edit.id, { ...byId.get(edit.id), ...edit });
      setSchemes([...byId.values()]);
    } catch (err) {
      console.error(err);
      setMessage('Could not load schemes. Check that the database rules are published.');
    }
  };

  useEffect(() => { if (isFounder) load(); }, [isFounder]);

  if (isFounder === null) return <div className="p-24 text-center text-muted">Checking access...</div>;
  if (!isFounder) return <Navigate to="/dashboard" replace />;

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const submit = async e => {
    e.preventDefault();
    const name = form.name.trim();
    const id = form.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id || !/^https:\/\//i.test(form.link.trim())) return setMessage('Enter a name in English and a link starting with https://');
    if (!form.id && schemes.some(s => s.id === id)) return setMessage('A scheme with this name already exists. Edit it instead.');

    setSaving(true);
    try {
      await saveScheme({
        id, name, offers: form.offers.trim(), eligibility: form.eligibility.trim(), link: form.link.trim(),
        sectors: form.sectors.trim(), stages: form.stages, verified: form.verified, active: form.active,
        updatedAt: new Date().toISOString()
      });
      setForm(EMPTY);
      setMessage(`Saved "${name}".`);
      await load();
    } catch (err) {
      console.error(err);
      setMessage('Could not save. Only founder accounts can change schemes.');
    } finally {
      setSaving(false);
    }
  };

  const input = (field, label, props = {}) => (
    <label className="block text-xs text-muted">
      {label}
      {props.rows
        ? <textarea className={`${FIELD} mt-1`} value={form[field]} onChange={e => set(field, e.target.value)} {...props} />
        : <input className={`${FIELD} mt-1`} value={form[field]} onChange={e => set(field, e.target.value)} {...props} />}
    </label>
  );

  return (
    <div className="bg-navy min-h-screen pt-24 pb-24 px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <form onSubmit={submit} className="glass-card p-6 space-y-4">
          <h1 className="text-2xl font-poppins font-bold text-white">{form.id ? 'Edit scheme' : 'Add a scheme'}</h1>
          {input('name', 'Name', { required: true, maxLength: 150 })}
          {input('offers', 'What it offers', { rows: 3, required: true, maxLength: 600 })}
          {input('eligibility', 'Who is eligible', { rows: 2, required: true, maxLength: 600 })}
          {input('link', 'Official link', { required: true, type: 'url', placeholder: 'https://' })}
          {input('sectors', 'Keywords (sectors it suits)', { maxLength: 300, placeholder: 'agriculture rural farming' })}
          <div className="flex flex-wrap gap-4 text-sm text-white">
            {STAGES.map(stage => (
              <label key={stage} className="flex items-center gap-2">
                <input type="checkbox" className="accent-saffron" checked={form.stages.includes(stage)}
                  onChange={e => set('stages', e.target.checked ? [...form.stages, stage] : form.stages.filter(s => s !== stage))} />
                {stage}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-white">
            <input type="checkbox" className="accent-saffron" checked={form.verified} onChange={e => set('verified', e.target.checked)} />
            I checked these details on the official website
          </label>
          <label className="flex items-center gap-2 text-sm text-white">
            <input type="checkbox" className="accent-saffron" checked={form.active} onChange={e => set('active', e.target.checked)} />
            Show to users
          </label>
          {message && <p className="text-sm text-saffron">{message}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">{saving ? 'Saving...' : 'Save scheme'}</button>
            {form.id && <button type="button" className="btn-ghost" onClick={() => setForm(EMPTY)}>Cancel</button>}
          </div>
        </form>

        <div className="space-y-3">
          <h2 className="text-xl font-poppins font-bold text-white">All schemes ({schemes.length})</h2>
          {schemes.map(s => (
            <div key={s.id} className="glass-card p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-white font-bold text-sm">{s.name}</p>
                <p className="text-xs text-muted">{s.active === false ? 'Hidden' : 'Visible'} · {s.verified ? 'Verified' : 'Not verified'}</p>
              </div>
              <button className="btn-ghost text-sm py-2 px-4" onClick={() => { setForm({ ...EMPTY, ...s }); setMessage(''); window.scrollTo(0, 0); }}>Edit</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
