import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

const TYPES = [
  ['text', 'Text answer'],
  ['rating', 'Rating scale'],
  ['choice', 'Multiple choice'],
  ['yesno', 'Yes / No'],
  ['number', 'Number'],
];

export function makeKey(label, existing) {
  let base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'field';
  let key = base;
  let i = 2;
  while (existing.includes(key)) key = `${base}_${i++}`;
  return key;
}

export default function FieldEditor({ fields, onChange }) {
  const update = (i, patch) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const remove = (i) => onChange(fields.filter((_, j) => j !== i));
  const move = (i, d) => {
    const next = [...fields];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const add = () => onChange([...fields, { key: makeKey('new_question', fields.map((f) => f.key)), label: '', type: 'text', options: [], required: true }]);

  return (
    <div className="space-y-3">
      {fields.map((f, i) => (
        <div key={f.key} className="card p-4">
          <div className="flex items-start gap-3">
            <span className="mt-2 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{i + 1}</span>
            <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_170px]">
              <input
                className="input"
                value={f.label}
                placeholder="What should the bot ask?"
                aria-label={`Question ${i + 1}`}
                onChange={(e) => update(i, { label: e.target.value })}
              />
              <select
                className="input"
                value={f.type}
                aria-label={`Answer type for question ${i + 1}`}
                onChange={(e) => {
                  const type = e.target.value;
                  update(i, { type, ...(type === 'rating' ? { min: f.min ?? 1, max: f.max ?? 5 } : {}) });
                }}
              >
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {f.type === 'rating' && (
                <div className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2">
                  Scale from
                  <input type="number" className="input w-20" value={f.min ?? 1} onChange={(e) => update(i, { min: Number(e.target.value) })} aria-label="Minimum" />
                  to
                  <input type="number" className="input w-20" value={f.max ?? 5} onChange={(e) => update(i, { max: Number(e.target.value) })} aria-label="Maximum" />
                </div>
              )}
              {f.type === 'choice' && (
                <input
                  className="input sm:col-span-2"
                  placeholder="Options, separated by commas"
                  defaultValue={(f.options || []).join(', ')}
                  onBlur={(e) => update(i, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                  aria-label="Options"
                />
              )}
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} className="h-4 w-4 rounded accent-indigo-600" />
                Required
              </label>
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <button type="button" className="btn-ghost p-1.5" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={16} /></button>
              <button type="button" className="btn-ghost p-1.5" disabled={i === fields.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={16} /></button>
              <button type="button" className="btn-danger p-1.5" onClick={() => remove(i)} aria-label="Remove question"><Trash2 size={16} /></button>
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="btn-secondary w-full border-dashed" onClick={add}><Plus size={16} /> Add a question</button>
    </div>
  );
}
