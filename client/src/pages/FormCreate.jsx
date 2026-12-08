import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import FieldEditor from '../components/FieldEditor';
import ShareCard from '../components/ShareCard';
import Spinner from '../components/Spinner';

const EXAMPLE = `Ask for their name (optional)
Which course or session they attended
Rate the overall session from 1 to 5
What they liked most
What could be improved
Was the pace too fast, too slow or just right
Would they recommend it to a friend`;

const TONES = ['friendly', 'professional', 'casual', 'encouraging'];

export default function FormCreate() {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [tone, setTone] = useState('friendly');
  const [fields, setFields] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  async function generate(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/forms/parse', { instructions });
      if (!data.fields.length) throw new Error('Could not find anything to collect. Try listing one item per line.');
      setFields(data.fields);
      if (!title.trim()) setTitle(data.title);
      if (!description.trim()) setDescription(data.description);
      setStep(2);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      if (fields.some((f) => !f.label.trim())) throw new Error('Every question needs some text.');
      const { data } = await api.post('/forms', { title, description, instructions, tone, fields });
      setSaved(data.form);
      setStep(3);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={16} /> Dashboard</Link>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">Create a feedback form</h1>

      <ol className="mt-4 flex gap-2 text-xs font-medium">
        {['Describe', 'Review', 'Share'].map((s, i) => (
          <li key={s} className={`rounded-full px-3 py-1 ${step === i + 1 ? 'bg-indigo-600 text-white' : step > i + 1 ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

      {step === 1 && (
        <form onSubmit={generate} className="mt-6 space-y-5">
          <div>
            <label className="label" htmlFor="title">Form title</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week 3 lecture feedback" />
          </div>
          <div>
            <div className="flex items-end justify-between">
              <label className="label" htmlFor="instructions">What do you want to collect?</label>
              <button type="button" className="mb-1 text-xs font-medium text-indigo-600 hover:underline" onClick={() => setInstructions(EXAMPLE)}>Use an example</button>
            </div>
            <textarea
              id="instructions"
              className="input min-h-48 font-mono"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={'Write it in plain words, one item per line. For example:\n\nAsk their name\nRate the course from 1 to 5\nWhat they liked and what to improve'}
              required
            />
            <p className="mt-1 text-xs text-slate-500">The AI will turn this into questions. You can review and edit them next.</p>
          </div>
          <div>
            <label className="label" htmlFor="tone">Chatbot tone</label>
            <select id="tone" className="input sm:w-60" value={tone} onChange={(e) => setTone(e.target.value)}>
              {TONES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
          </div>
          <button className="btn-primary" disabled={busy || instructions.trim().length < 3}>
            {busy ? <><Spinner className="h-4 w-4 text-white" /> Generating…</> : <><Sparkles size={16} /> Generate questions</>}
          </button>
        </form>
      )}

      {step === 2 && (
        <div className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="title2">Form title</label>
              <input id="title2" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="desc">Intro shown to respondents</label>
              <input id="desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
          <div>
            <h2 className="label">Questions the chatbot will ask</h2>
            <FieldEditor fields={fields} onChange={setFields} />
          </div>
          <div className="flex justify-between gap-3">
            <button className="btn-secondary" onClick={() => setStep(1)} disabled={busy}>Back</button>
            <button className="btn-primary" onClick={save} disabled={busy || !title.trim() || !fields.length}>
              {busy ? 'Saving…' : 'Save & get link'}
            </button>
          </div>
        </div>
      )}

      {step === 3 && saved && (
        <div className="mt-6 space-y-5">
          <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <strong>{saved.title}</strong> is live. Share the link or QR code below.
          </div>
          <ShareCard form={saved} />
          <div className="flex gap-3">
            <Link to={`/dashboard/forms/${saved._id}`} className="btn-primary">View responses</Link>
            <Link to="/dashboard" className="btn-secondary">Back to dashboard</Link>
          </div>
        </div>
      )}
    </div>
  );
}
