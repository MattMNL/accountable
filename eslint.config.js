// ESLint for the frontend, its end-to-end tests and the scripts: npm run check:eslint.
// Prettier owns the formatting, so its config comes last and turns off the rules that would argue with it.
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['**/dist/', '**/coverage/', 'test-results/', 'playwright-report/', 'docs/', 'course/', 'community_contributions/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.js', 'scripts/**', 'e2e/**', 'frontend/vite.config.ts', '.claude/hooks/**'],
    languageOptions: { globals: globals.node },
  },
  // TanStack Virtual's useVirtualizer, which every table scrolls with, has no version React Compiler
  // can memoize, and this project doesn't use the compiler. The rule stays on everywhere else.
  {
    files: ['frontend/src/components/DataTable/DataTable.tsx'],
    rules: { 'react-hooks/incompatible-library': 'off' },
  },
  // No function above a cyclomatic complexity of 15 (docs/STANDARDS.md).
  { rules: { complexity: ['error', 15] } },
  prettier,
)
