import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, RotateCcw, SendHorizontal } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import Spinner from '../components/Spinner';

const storageKey = (slug) => `feedbot:${slug}`;

function Bubble({ role, text }) {
  const mine = role === 'user';
  return (
    <div className={`flex items-end gap-2 ${mine ? 'justify-end' : ''}`}>
      {!mine && <img src="/favicon.svg" alt="" className="h-7 w-7 shrink-0 rounded-lg" />}
      <p className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-snug ${mine ? 'rounded-br-sm bg-indigo-600 text-white' : 'rounded-bl-sm bg-white text-slate-800 shadow-sm'}`}>
        {text}
      </p>
    </div>
  );
}

function Typing() {
  return (
    <div className="flex items-end gap-2" aria-label="Assistant is typing">
      <img src="/favicon.svg" alt="" className="h-7 w-7 shrink-0 rounded-lg" />
      <div className="flex gap-1 rounded-2xl rounded-bl-sm bg-white px-4 py-3 shadow-sm">
        {[0, 1, 2].map((i) => <span key={i} className="typing-dot h-2 w-2 rounded-full bg-slate-400" />)}
      </div>
    </div>
  );
}

export default function ChatPage() {
  const { slug } = useParams();
  const [form, setForm] = useState(null);
  const [fatal, setFatal] = useState('');
  const [responseId, setResponseId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState('');
  const [input, setInput] = useState('');
  const bottom = useRef(null);
  const inputRef = useRef(null);
  const started = useRef(false);
  const sending = useRef(false); // blocks double-sends before React re-renders

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const { data } = await api.get(`/public/forms/${slug}`);
        setForm(data.form);
        document.title = `${data.form.title} · Feedback`;
        const saved = localStorage.getItem(storageKey(slug));
        if (saved) {
          try {
            const r = await api.get(`/public/forms/${slug}/responses/${saved}`);
            setResponseId(saved);
            setMessages(r.data.messages);
            setProgress(r.data.progress);
            setDone(r.data.done);
            return;
          } catch {
            localStorage.removeItem(storageKey(slug));
          }
        }
        await start();
      } catch (e) {
        setFatal(errorMessage(e, 'This feedback link is not available.'));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  async function start() {
    setThinking(true);
    setError('');
    try {
      const { data } = await api.post(`/public/forms/${slug}/start`);
      localStorage.setItem(storageKey(slug), data.responseId);
      setResponseId(data.responseId);
      setMessages([{ role: 'model', text: data.reply }]);
      setProgress(data.progress);
      setDone(data.done);
    } catch (e) {
      setError(errorMessage(e, 'Could not start the chat.'));
    } finally {
      setThinking(false);
      inputRef.current?.focus();
    }
  }

  async function send(e) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending.current || done || !responseId) return;
    sending.current = true;
    setInput('');
    setError('');
    setMessages((m) => [...m, { role: 'user', text }]);
    setThinking(true);
    try {
      const { data } = await api.post(`/public/forms/${slug}/responses/${responseId}/messages`, { text });
      setMessages((m) => [...m, { role: 'model', text: data.reply }]);
      setProgress(data.progress);
      setDone(data.done);
    } catch (err) {
      setError(errorMessage(err, 'Message failed to send.'));
      setMessages((m) => m.slice(0, -1));
      setInput(text);
    } finally {
      sending.current = false;
      setThinking(false);
      inputRef.current?.focus();
    }
  }

  function restart() {
    localStorage.removeItem(storageKey(slug));
    setMessages([]);
    setDone(false);
    setProgress(0);
    start();
  }

  if (fatal) {
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-50 px-6 text-center">
        <div>
          <img src="/favicon.svg" alt="" className="mx-auto h-12 w-12 opacity-60" />
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Feedback unavailable</h1>
          <p className="mt-1 text-sm text-slate-500">{fatal}</p>
        </div>
      </div>
    );
  }

  if (!form) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;

  return (
    <div className="flex h-dvh flex-col bg-slate-100">
      <header className="shrink-0 bg-indigo-600 text-white shadow">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-lg ring-2 ring-white/30" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-semibold">{form.title}</h1>
            <p className="truncate text-xs text-indigo-100">{form.description || 'AI feedback assistant'}</p>
          </div>
        </div>
        <div className="h-1 bg-indigo-800/40" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
          <div className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-3 px-4 py-5">
          {messages.map((m, i) => <Bubble key={i} {...m} />)}
          {thinking && <Typing />}
          {done && (
            <div className="mt-6 rounded-2xl bg-white p-6 text-center shadow-sm">
              <CheckCircle2 className="mx-auto text-emerald-500" size={40} />
              <h2 className="mt-2 font-semibold text-slate-900">Thanks, your feedback was submitted!</h2>
              <p className="mt-1 text-sm text-slate-500">You can close this page now.</p>
              <button className="btn-ghost mt-3 text-xs" onClick={restart}><RotateCcw size={14} /> Submit another response</button>
            </div>
          )}
          {error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700" role="alert">
              {error}{' '}
              {!responseId && <button className="font-medium underline" onClick={start}>Try again</button>}
            </div>
          )}
          <div ref={bottom} />
        </div>
      </main>

      {!done && (
        <form onSubmit={send} className="shrink-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-2xl items-end gap-2 px-3 py-3">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Type your answer…"
              maxLength={2000}
              aria-label="Your message"
              className="input max-h-32 min-h-11 flex-1 resize-none rounded-2xl py-2.5 text-[15px]"
              disabled={!responseId}
            />
            <button className="btn-primary h-11 w-11 shrink-0 rounded-full p-0" disabled={!input.trim() || thinking || !responseId} aria-label="Send">
              <SendHorizontal size={18} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
