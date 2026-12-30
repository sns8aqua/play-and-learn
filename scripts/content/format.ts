/**
 * Deterministic JSON formatter for content files, so tool-written files and hand edits diff cleanly.
 * Objects holding only simple values and short simple arrays stay on one line when they fit.
 */
const WIDTH = 100;

const isPrimitive = (v: unknown) => v === null || typeof v !== 'object';

function inline(value: unknown): string | null {
  if (isPrimitive(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    const parts = value.map((v) => (isPrimitive(v) ? JSON.stringify(v) : null));
    return parts.includes(null) ? null : `[${parts.join(', ')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  const parts = entries.map(([k, v]) => (isPrimitive(v) ? `${JSON.stringify(k)}: ${JSON.stringify(v)}` : null));
  return parts.includes(null) ? null : `{ ${parts.join(', ')} }`;
}

function write(value: unknown, indent: string, prefixLength: number): string {
  const flat = inline(value);
  if (isPrimitive(value)) return flat as string;
  if (flat !== null && indent.length + prefixLength + flat.length <= WIDTH) return flat;
  const next = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const lines = value.map((v) => `${next}${write(v, next, 0)}`);
    return `[\n${lines.join(',\n')}\n${indent}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  const lines = entries.map(([k, v]) => {
    const key = `${JSON.stringify(k)}: `;
    return `${next}${key}${write(v, next, key.length)}`;
  });
  return `{\n${lines.join(',\n')}\n${indent}}`;
}

export function formatContent(value: unknown): string {
  return `${write(value, '', 0)}\n`;
}
