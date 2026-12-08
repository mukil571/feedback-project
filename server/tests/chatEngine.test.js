import { describe, expect, it } from 'vitest';
import { coerceValue, isComplete, progressOf, buildSystemPrompt, SKIPPED } from '../src/services/chatEngine.js';
import { mockParse } from '../src/services/gemini.js';

describe('coerceValue', () => {
  it('parses ratings within range only', () => {
    const f = { type: 'rating', min: 1, max: 5, required: true };
    expect(coerceValue(f, '4')).toBe(4);
    expect(coerceValue(f, 'I would say 5')).toBe(5);
    expect(coerceValue(f, '9')).toBeUndefined();
    expect(coerceValue(f, 'great')).toBeUndefined();
  });
  it('normalises yes/no', () => {
    const f = { type: 'yesno', required: true };
    expect(coerceValue(f, 'Yeah definitely')).toBe('yes');
    expect(coerceValue(f, 'nope')).toBe('no');
    expect(coerceValue(f, 'maybe')).toBeUndefined();
  });
  it('matches choice options', () => {
    const f = { type: 'choice', options: ['Online', 'In person'], required: true };
    expect(coerceValue(f, 'in person')).toBe('In person');
    expect(coerceValue(f, 'mostly online I guess')).toBe('Online');
    expect(coerceValue(f, 'hybrid')).toBeUndefined();
  });
  it('allows skipping optional fields only', () => {
    expect(coerceValue({ type: 'text', required: false }, 'skip')).toBe(SKIPPED);
    expect(coerceValue({ type: 'text', required: true }, 'skip')).toBeUndefined();
  });
});

describe('completion', () => {
  const form = {
    title: 'Course',
    fields: [
      { key: 'a', label: 'A', type: 'text', required: true },
      { key: 'b', label: 'B', type: 'text', required: false },
    ],
  };
  it('requires only required fields', () => {
    expect(isComplete(form, {})).toBe(false);
    expect(isComplete(form, { a: 'x' })).toBe(true);
    expect(progressOf(form, { a: 'x' })).toBe(0.5);
  });
  it('lists missing fields in the prompt', () => {
    const p = buildSystemPrompt(form, { a: 'x' });
    expect(p).toContain('- a = "x"');
    expect(p).toMatch(/Still missing[\s\S]*- b:/);
  });
});

describe('mockParse', () => {
  it('infers field types from plain text', () => {
    const { fields } = mockParse('Ask their name\nRate the course 1-10\nWhat they liked\nWould they recommend it');
    expect(fields.map((f) => f.type)).toEqual(['text', 'rating', 'text', 'yesno']);
    expect(fields[1]).toMatchObject({ min: 1, max: 10 });
  });
});
