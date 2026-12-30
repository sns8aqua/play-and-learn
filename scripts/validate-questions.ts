/**
 * Validates every question bank. Run with `npm run validate:questions`.
 * Loads TS sources through Vite's SSR loader so the `@/` alias and extensionless imports work.
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { QUESTION_BANKS } = await server.ssrLoadModule('/src/games/quizContent.ts');
  const { validateQuestions } = await server.ssrLoadModule('/src/core/questions/validate.ts');
  let failed = false;
  for (const bank of QUESTION_BANKS) {
    const errors: string[] = validateQuestions(bank.questions, {
      minPerDifficulty: bank.minPerDifficulty,
    });
    console.log(`${bank.gameId}: ${bank.questions.length} questions, ${errors.length} problems`);
    for (const e of errors) console.error(`  - ${e}`);
    if (errors.length) failed = true;
  }
  process.exitCode = failed ? 1 : 0;
} finally {
  await server.close();
}
