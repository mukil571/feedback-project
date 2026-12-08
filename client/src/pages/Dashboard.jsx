import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, MessageSquareText, Plus } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import Spinner from '../components/Spinner';

function Stat({ label, value }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const [forms, setForms] = useState(null);
  const [error, setError] = useState('');
  const [aiMode, setAiMode] = useState('');

  useEffect(() => {
    api.get('/health').then((r) => setAiMode(r.data.aiMode)).catch(() => {});
    api.get('/forms').then((r) => setForms(r.data.forms)).catch((e) => setError(errorMessage(e)));
  }, []);

  async function toggleActive(form) {
    const isActive = !form.isActive;
    setForms((fs) => fs.map((f) => (f._id === form._id ? { ...f, isActive } : f)));
    try {
      await api.patch(`/forms/${form._id}`, { isActive });
    } catch (e) {
      setForms((fs) => fs.map((f) => (f._id === form._id ? { ...f, isActive: !isActive } : f)));
      setError(errorMessage(e));
    }
  }

  if (error && !forms) return <p className="text-red-600">{error}</p>;
  if (!forms) return <div className="grid place-items-center py-24"><Spinner /></div>;

  const totals = forms.reduce((t, f) => ({ total: t.total + f.stats.total, completed: t.completed + f.stats.completed }), { total: 0, completed: 0 });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">Your feedback forms and how they're doing.</p>
        </div>
        <Link to="/dashboard/forms/new" className="btn-primary"><Plus size={16} /> Create new form</Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Forms" value={forms.length} />
        <Stat label="Conversations" value={totals.total} />
        <Stat label="Completed responses" value={totals.completed} />
      </div>

      {aiMode === 'mock' && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Demo mode: no Gemini API key is configured, so a simple scripted bot asks the questions in order.
          Add <code className="font-mono">GEMINI_API_KEY</code> to <code className="font-mono">server/.env</code> for the real AI.
        </p>
      )}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {forms.length === 0 ? (
        <div className="card mt-8 flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-indigo-100 text-indigo-700"><ClipboardList /></span>
          <h2 className="mt-4 font-semibold text-slate-900">No forms yet</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">Describe what you want to ask in plain words and we'll turn it into a chatbot you can share with a link or QR code.</p>
          <Link to="/dashboard/forms/new" className="btn-primary mt-6"><Plus size={16} /> Create your first form</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {forms.map((f) => (
            <div key={f._id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/dashboard/forms/${f._id}`} className="font-semibold text-slate-900 hover:text-indigo-600">{f.title}</Link>
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs text-slate-500">
                  <input type="checkbox" className="peer sr-only" checked={f.isActive} onChange={() => toggleActive(f)} />
                  <span className="relative h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-emerald-500 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
                  {f.isActive ? 'Open' : 'Closed'}
                </label>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{f.description || `${f.fields.length} things to collect`}</p>
              <div className="mt-4 flex items-center gap-4 text-sm text-slate-600">
                <span className="flex items-center gap-1.5"><MessageSquareText size={16} className="text-slate-400" /> {f.stats.completed} completed</span>
                {f.stats.inProgress > 0 && <span className="text-slate-400">{f.stats.inProgress} in progress</span>}
              </div>
              <div className="mt-auto flex justify-between pt-5 text-xs text-slate-400">
                <span>Created {new Date(f.createdAt).toLocaleDateString()}</span>
                <Link to={`/dashboard/forms/${f._id}`} className="font-medium text-indigo-600 hover:underline">View responses →</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
