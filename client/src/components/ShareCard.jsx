import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import { publicFormUrl } from '../api/client';

export default function ShareCard({ form }) {
  const url = publicFormUrl(form.slug);
  const [copied, setCopied] = useState(false);
  const wrapper = useRef(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link', url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function download() {
    const canvas = wrapper.current?.querySelector('canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${form.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'feedback'}-qr.png`;
    a.click();
  }

  return (
    <div className="card flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start">
      <div ref={wrapper} className="rounded-xl border border-slate-200 bg-white p-3">
        <QRCodeCanvas value={url} size={180} marginSize={1} level="M" title={`QR code for ${form.title}`} />
      </div>
      <div className="w-full min-w-0 flex-1">
        <h3 className="font-semibold text-slate-900">Share with your students or users</h3>
        <p className="mt-1 text-sm text-slate-500">Anyone with the link or QR code can chat with the feedback bot. No login needed.</p>
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1.5 pl-3">
          <code className="min-w-0 flex-1 truncate text-sm text-slate-700" data-testid="public-url">{url}</code>
          <button className="btn-primary shrink-0 px-3 py-1.5" onClick={copy}>
            {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy</>}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={download}><Download size={16} /> Download QR</button>
          <a className="btn-secondary" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Try it</a>
        </div>
        {!form.isActive && <p className="mt-3 text-sm text-amber-700">This form is closed, so the link won't accept new responses.</p>}
      </div>
    </div>
  );
}
