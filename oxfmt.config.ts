import { defineConfig } from 'oxfmt'

export default defineConfig({
  printWidth: 95,
  tabWidth: 2,
  useTabs: false,
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  sortImports: {
    order: 'asc',
  },
  // The formatter breaks the code inside templates.
  ignorePatterns: ['src/storage/sqlite/migrations', 'server/templates', 'public/main.css'],
})
