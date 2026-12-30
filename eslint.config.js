import { readdirSync } from 'node:fs';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Architecture rules, see BEST_PRACTICES.md. Engines are pure: no UI, no browser, no clock, no unseeded randomness.
const UI_PACKAGES = ['react-dom', 'react-router-dom', 'zustand', 'framer-motion', 'lucide-react'];
const pureImports = {
  paths: [
    ...UI_PACKAGES.map((name) => ({ name, message: 'Pure code must not depend on UI libraries.' })),
    { name: 'react', allowTypeImports: true, message: 'Pure code may only import React types.' },
  ],
  patterns: [
    {
      group: ['@/platform/**', '@/components/**', '**/platform/**', '**/components/**'],
      message: 'Pure code must not import UI or platform code.',
    },
  ],
};
const pureRules = {
  'no-restricted-imports': ['error', pureImports],
  'no-restricted-properties': [
    'error',
    {
      object: 'Math',
      property: 'random',
      message: 'Use the injected seeded Rng (src/core/rng.ts).',
    },
    { object: 'Date', property: 'now', message: 'Inject time as a parameter.' },
    { object: 'performance', property: 'now', message: 'Inject time as a parameter.' },
  ],
  'no-restricted-globals': [
    'error',
    ...['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'fetch'].map(
      (name) => ({
        name,
        message: 'Pure code must not touch the browser.',
      }),
    ),
  ],
  'no-restricted-syntax': [
    'error',
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: 'Inject time as a parameter.',
    },
  ],
};

// A game may not import another game's internals (they only meet in the registry).
const gameIds = readdirSync('src/games', { withFileTypes: true })
  .filter((e) => e.isDirectory() && !['content', 'dummy'].includes(e.name))
  .map((e) => e.name);
const isolationConfigs = gameIds.flatMap((id) => {
  const others = gameIds.filter((o) => o !== id);
  const isolation = {
    group: [
      ...others.map((o) => `@/games/${o}/**`),
      ...others.map((o) => `../${o}/**`),
      '@/platform/stores/**',
      '@/platform/session/**',
    ],
    message:
      'Games are isolated: no other game, no platform stores/session. Receive state via GameViewProps.',
  };
  const routerBan = {
    name: 'react-router-dom',
    message: 'Games never navigate; the platform does.',
  };
  return [
    {
      files: [`src/games/${id}/**/*.{ts,tsx}`],
      rules: { 'no-restricted-imports': ['error', { paths: [routerBan], patterns: [isolation] }] },
    },
    {
      // Engines and data keep the pure-code import bans too (a later rule replaces an earlier one).
      files: [`src/games/${id}/engine.ts`, `src/games/${id}/data/**/*.ts`],
      ignores: ['**/*.test.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          { paths: pureImports.paths, patterns: [...pureImports.patterns, isolation] },
        ],
      },
    },
  ];
});

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mjs}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      eqeqeq: ['error', 'always'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  {
    // Components stay small: extract hooks/subcomponents (ARCHITECTURE.md section 14).
    files: ['src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: { 'max-lines': ['warn', { max: 150, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: [
      'src/core/**/*.{ts,tsx}',
      'src/games/*/engine.ts',
      'src/games/content/**/*.ts',
      'src/games/*/data/**/*.ts',
    ],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: pureRules,
  },
  {
    // The core is framework-agnostic and knows nothing about games.
    files: ['src/core/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...pureImports,
          patterns: [
            ...pureImports.patterns,
            { group: ['@/games/**', '**/games/**'], message: 'core must not import games.' },
          ],
        },
      ],
    },
  },
  ...isolationConfigs,
);
