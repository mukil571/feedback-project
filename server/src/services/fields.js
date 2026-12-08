import { config } from '../config.js';

export const SKIPPED = '(skipped)';

/** Convert a raw extracted value to the field's type. Returns undefined if invalid. */
export function coerceValue(field, raw) {
  if (raw === undefined || raw === null) return undefined;
  const text = String(raw).trim();
  if (!text) return undefined;
  if (/^(skip|skipped|\(skipped\)|n\/a|none|pass)$/i.test(text)) return field.required ? undefined : SKIPPED;

  switch (field.type) {
    case 'rating': {
      const n = Number(text.match(/-?\d+(\.\d+)?/)?.[0]);
      const min = field.min ?? 1;
      const max = field.max ?? 5;
      if (!Number.isFinite(n) || n < min || n > max) return undefined;
      return n;
    }
    case 'number': {
      const n = Number(text.match(/-?\d+(\.\d+)?/)?.[0]);
      return Number.isFinite(n) ? n : undefined;
    }
    case 'yesno': {
      if (/^(y|yes|yeah|yep|sure|definitely|absolutely|true|of course)\b/i.test(text)) return 'yes';
      if (/^(n|no|nope|nah|not really|false|never)\b/i.test(text)) return 'no';
      return undefined;
    }
    case 'choice': {
      if (!field.options?.length) return text;
      const match = field.options.find((o) => o.toLowerCase() === text.toLowerCase())
        || field.options.find((o) => text.toLowerCase().includes(o.toLowerCase()));
      return match;
    }
    default:
      return text.slice(0, config.maxMessageLength);
  }
}
