import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, MessageCircle, PencilLine, QrCode, Sparkles } from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';

const steps = [
  { icon: PencilLine, title: 'Describe it in plain words', text: '“Ask their name, rate the lecture 1-5, what they liked and what to improve.” That\'s the whole setup.' },
  { icon: QrCode, title: 'Share a link or QR code', text: 'Every form gets its own link and a QR code you can put on a slide, a poster or a classroom door.' },
  { icon: MessageCircle, title: 'AI collects the answers', text: 'Students chat with a friendly assistant that asks one question at a time and follows up on vague answers.' },
];

function ChatPreview() {
  const msgs = [
    ['bot', 'Hi! Thanks for joining today\'s workshop. What\'s your name?'],
    ['user', 'I\'m Arjun'],
    ['bot', 'Nice to meet you, Arjun! On a scale of 1 to 5, how would you rate the session?'],
    ['user', 'Probably a 4, the examples were great'],
    ['bot', 'Glad the examples helped! What one thing would have made it a 5?'],
  ];
  return (
    <div className="card mx-auto w-full max-w-sm overflow-hidden shadow-xl">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-indigo-600 px-4 py-3 text-white">
        <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-lg ring-2 ring-white/30" />
        <div>
          <p className="text-sm font-semibold">Workshop feedback</p>
          <p className="text-xs text-indigo-100">AI assistant · online</p>
        </div>
      </div>
      <div className="space-y-3 bg-slate-50 p-4">
        {msgs.map(([who, text], i) => (
          <div key={i} className={`flex ${who === 'user' ? 'justify-end' : ''}`}>
            <p className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${who === 'user' ? 'rounded-br-sm bg-indigo-600 text-white' : 'rounded-bl-sm bg-white text-slate-800 shadow-sm'}`}>{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Landing() {
  const { admin } = useAuth();
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav className="flex items-center gap-2">
          {admin ? (
            <Link to="/dashboard" className="btn-primary">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            <Sparkles size={14} /> Powered by Google Gemini
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Feedback forms people actually enjoy filling in.
          </h1>
          <p className="mt-5 text-lg text-slate-600">
            Write what you want to know in plain English. Feedbot turns it into a friendly chat that interviews your students or users and hands you clean, structured answers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={admin ? '/dashboard' : '/register'} className="btn-primary px-5 py-3 text-base">
              Create your first form <ArrowRight size={18} />
            </Link>
            {!admin && <Link to="/login" className="btn-secondary px-5 py-3 text-base">I have an account</Link>}
          </div>
        </div>
        <ChatPreview />
      </section>

      <section className="border-t border-slate-100 bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-bold text-slate-900">How it works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="card p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-indigo-100 text-indigo-700"><Icon size={20} /></span>
                  <span className="text-sm font-medium text-slate-400">Step {i + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </div>
          <div className="card mx-auto mt-10 flex max-w-3xl items-start gap-4 p-6">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><BarChart3 size={20} /></span>
            <div>
              <h3 className="font-semibold text-slate-900">Answers, transcripts and AI summaries</h3>
              <p className="mt-1 text-sm text-slate-600">See every response as a table, read the full conversations, export to CSV, and get an AI summary of themes and suggestions in one click.</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="py-8 text-center text-sm text-slate-400">© {new Date().getFullYear()} Feedbot</footer>
    </div>
  );
}
