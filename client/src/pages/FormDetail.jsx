import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import ShareCard from '../components/ShareCard';
import FieldEditor from '../components/FieldEditor';
import Spinner from '../components/Spinner';

const TABS = ['Responses', 'Transcripts', 'AI summary', 'Share', 'Settings'];

function formatValue(v) {
  if (v === undefined || v === null || v === '') return <span className="text-slate-300">—</span>;
  if (v === '(skipped)') return <span className="text-slate-400 italic">skipped</span>;
  return String(v);
}

function StatusBadge({ status }) {
  return status === 'completed'
    ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Completed</span>
    : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">In progress</span>;
}

function ResponsesTable({ form, responses, onDelete }) {
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? responses : responses.filter((r) => r.status === 'completed');
  return (
    <div>
      <label className="mb-3 flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
        Include unfinished conversations
      </label>
      {rows.length === 0 ? (
        <p className="card px-6 py-12 text-center text-sm text-slate-500">No responses yet. Share the link to start collecting feedback.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">When</th>
                {showAll && <th className="px-4 py-3 font-medium">Status</th>}
                {form.fields.map((f) => <th key={f.key} className="min-w-40 px-4 py-3 font-medium">{f.label}</th>)}
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r._id} className="align-top hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{new Date(r.updatedAt).toLocaleString()}</td>
                  {showAll && <td className="px-4 py-3"><StatusBadge status={r.status} /></td>}
                  {form.fields.map((f) => <td key={f.key} className="px-4 py-3 text-slate-800">{formatValue(r.answers?.[f.key])}</td>)}
                  <td className="px-4 py-3">
                    <button className="btn-danger p-1.5" onClick={() => onDelete(r)} aria-label="Delete response"><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Transcripts({ responses }) {
  const [openId, setOpenId] = useState(responses[0]?._id);
  if (!responses.length) return <p className="card px-6 py-12 text-center text-sm text-slate-500">No conversations yet.</p>;
  const open = responses.find((r) => r._id === openId) || responses[0];
  return (
    <div className="grid gap-4 md:grid-cols-[260px_1fr]">
      <ul className="card max-h-[32rem] divide-y divide-slate-100 overflow-y-auto">
        {responses.map((r) => (
          <li key={r._id}>
            <button
              className={`w-full px-4 py-3 text-left text-sm hover:bg-slate-50 ${r._id === open._id ? 'bg-indigo-50' : ''}`}
              onClick={() => setOpenId(r._id)}
            >
              <span className="block font-medium text-slate-800">{r.respondentName || 'Anonymous'}</span>
              <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                {new Date(r.createdAt).toLocaleString()} <StatusBadge status={r.status} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="card max-h-[32rem] space-y-3 overflow-y-auto bg-slate-50 p-4">
        {open.messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}>
            <p className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.role === 'user' ? 'rounded-br-sm bg-indigo-600 text-white' : 'rounded-bl-sm bg-white text-slate-800 shadow-sm'}`}>{m.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Summary({ formId, completed }) {
  const [state, setState] = useState({ loading: false, data: null, error: '' });
  async function run() {
    setState({ loading: true, data: null, error: '' });
    try {
      const { data } = await api.post(`/forms/${formId}/summary`);
      setState({ loading: false, data, error: '' });
    } catch (e) {
      setState({ loading: false, data: null, error: errorMessage(e) });
    }
  }
  const s = state.data?.summary;
  const tone = { positive: 'bg-emerald-50 text-emerald-700', negative: 'bg-red-50 text-red-700', mixed: 'bg-amber-50 text-amber-700', neutral: 'bg-slate-100 text-slate-700' };
  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">AI summary</h3>
          <p className="text-sm text-slate-500">Gemini reads all completed responses and pulls out themes and suggestions.</p>
        </div>
        <button className="btn-primary" onClick={run} disabled={state.loading || !completed}>
          {state.loading ? <><Spinner className="h-4 w-4 text-white" /> Analysing…</> : s ? <><RefreshCw size={16} /> Regenerate</> : <><Sparkles size={16} /> Summarise {completed} responses</>}
        </button>
      </div>
      {!completed && <p className="mt-4 text-sm text-slate-500">You'll be able to summarise once someone completes the form.</p>}
      {state.error && <p className="mt-4 text-sm text-red-600">{state.error}</p>}
      {s && (
        <div className="mt-6 space-y-5">
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500">Overall sentiment</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${tone[s.sentiment] || tone.neutral}`}>{s.sentiment}</span>
            <span className="text-xs text-slate-400">· based on {state.data.basedOn} responses</span>
          </div>
          <p className="text-slate-700">{s.overview}</p>
          {s.themes?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Key themes</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">{s.themes.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </div>
          )}
          {s.suggestions?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Suggestions</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">{s.suggestions.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Settings({ form, onSaved, onDelete }) {
  const [title, setTitle] = useState(form.title);
  const [description, setDescription] = useState(form.description);
  const [fields, setFields] = useState(form.fields);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setMsg('');
    try {
      const { data } = await api.patch(`/forms/${form._id}`, { title, description, fields });
      onSaved(data.form);
      setMsg('Saved.');
    } catch (e) {
      setMsg(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="s-title">Title</label>
          <input id="s-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="s-desc">Intro shown to respondents</label>
          <input id="s-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </div>
      <div>
        <h3 className="label">Questions</h3>
        <p className="mb-3 text-xs text-slate-500">Changing questions affects new conversations; existing answers are kept.</p>
        <FieldEditor fields={fields} onChange={setFields} />
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
      <div className="card border-red-200 p-5">
        <h3 className="font-semibold text-red-700">Delete form</h3>
        <p className="mt-1 text-sm text-slate-600">This removes the form and all of its responses. The link will stop working.</p>
        <button className="btn-secondary mt-3 border-red-300 text-red-700 hover:bg-red-50" onClick={onDelete}><Trash2 size={16} /> Delete form</button>
      </div>
    </div>
  );
}

export default function FormDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [responses, setResponses] = useState([]);
  const [tab, setTab] = useState(TABS[0]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [f, r] = await Promise.all([api.get(`/forms/${id}`), api.get(`/forms/${id}/responses`)]);
      setForm(f.data.form);
      setResponses(r.data.responses);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function deleteForm() {
    if (!window.confirm(`Delete "${form.title}" and all its responses?`)) return;
    await api.delete(`/forms/${id}`);
    navigate('/dashboard');
  }

  async function deleteResponse(r) {
    if (!window.confirm('Delete this response?')) return;
    await api.delete(`/forms/${id}/responses/${r._id}`);
    setResponses((rs) => rs.filter((x) => x._id !== r._id));
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!form) return <div className="grid place-items-center py-24"><Spinner /></div>;

  const completed = responses.filter((r) => r.status === 'completed').length;

  return (
    <div>
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={16} /> Dashboard</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{form.title}</h1>
          <p className="text-sm text-slate-500">
            {completed} completed · {responses.length - completed} in progress · {form.isActive ? 'Open' : 'Closed'}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={load}><RefreshCw size={16} /> Refresh</button>
          <a className="btn-secondary" href={`/api/forms/${id}/export.csv`}><Download size={16} /> Export CSV</a>
        </div>
      </div>

      <div className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${tab === t ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'Responses' && <ResponsesTable form={form} responses={responses} onDelete={deleteResponse} />}
        {tab === 'Transcripts' && <Transcripts responses={responses} />}
        {tab === 'AI summary' && <Summary formId={id} completed={completed} />}
        {tab === 'Share' && <ShareCard form={form} />}
        {tab === 'Settings' && <Settings form={form} onSaved={setForm} onDelete={deleteForm} />}
      </div>
    </div>
  );
}
