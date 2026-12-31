import { defineConfig } from 'oxlint'

export default defineConfig({
  ignorePatterns: ['.claude/skills'],
  plugins: ['eslint', 'typescript', 'oxc', 'import', 'promise', 'unicorn'],
  categories: {
    correctness: 'error',
    suspicious: 'warn',
  },
  rules: {
    'typescript/no-explicit-any': 'error',
    'no-console': 'warn',
    'no-debugger': 'error',
    eqeqeq: 'error',
    curly: 'error',
    'no-restricted-imports': [
      'error',
      { patterns: [{ group: ['../*'], message: 'Use an alias: #src/ or #server/.' }] },
    ],
  },
  overrides: [{ files: ['tests/**/*.test.ts'], plugins: ['vitest'] }],
})
