/**
 * Entry for the content tooling: `node scripts/content-cli.ts <validate|report|export|import> [args]`.
 * Loads the TS sources through Vite's SSR loader so the `@/` alias and extensionless imports work.
 */
import { createServer } from 'vite';

const [command = '', ...args] = process.argv.slice(2);
const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { run } = await server.ssrLoadModule('/scripts/content/cli.ts');
  process.exitCode = run(command, args) as number;
} finally {
  await server.close();
}
