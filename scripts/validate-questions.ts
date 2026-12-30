/**
 * Validates every content bank (`npm run validate:questions`; add `-- --release` to fail on drafts).
 * Thin wrapper over the content CLI.
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { run } = await server.ssrLoadModule('/scripts/content/cli.ts');
  process.exitCode = run('validate', process.argv.slice(2)) as number;
} finally {
  await server.close();
}
