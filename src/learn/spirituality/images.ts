// Images are optional, bundled files named after the content id: src/assets/spirituality/<gods|festivals>/<id>.webp
// (.jpg, .jpeg, .png also work). Missing images fall back to a placeholder in the UI.
const files = import.meta.glob('../../assets/spirituality/*/*.{webp,jpg,jpeg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const byKey = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const m = /\/(gods|festivals)\/([^/]+)\.[a-z]+$/.exec(path);
  if (m) byKey.set(`${m[1]}/${m[2]}`, url);
}

export const imageFor = (kind: 'gods' | 'festivals', id: string): string | undefined =>
  byKey.get(`${kind}/${id}`);
