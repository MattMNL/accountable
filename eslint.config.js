// ESLint for the frontend, its end-to-end tests and the scripts: npm run check:eslint.
// Prettier owns the formatting, so its config comes last and turns off the rules that would argue with it.
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// A key pressed before the app has done what the last one asked can get lost: Radix moves a menu's
// focus, and dnd-kit starts listening for the arrow keys, in a timer. On a slow computer such a test
// passes, and on a fast one it fails. Text typed straight after a key is lost the same way.
const keyboard = (method) =>
  `ExpressionStatement[expression.argument.callee.object.property.name='keyboard'][expression.argument.callee.property.name='${method}']`
const KEY_PRESS = keyboard('press')
const LOOP = ':matches(ForStatement, ForOfStatement, WhileStatement, DoWhileStatement)'
const WAIT_FOR_THE_KEY = 'Wait for what a key did, such as with expect(…).toBeFocused(), before pressing the next or typing.'

// ESLint's own no-empty sees an empty catch block, but not a promise's .catch(() => {}).
const NO_EMPTY_CATCH = {
  selector:
    "CallExpression[callee.property.name='catch'] > :matches(ArrowFunctionExpression, FunctionExpression) > BlockStatement[body.length=0]",
  message: 'Handle the error, or let it through: this one would be lost (docs/STANDARDS.md, section 8).',
}

// The page of a record stays the same component when the address changes to another record, such as with the browser's
// Back button, and so does what it draws. Without a key, a form left open would save on the next record (TBL-6).
const RECORD_PAGE = ":function:has(CallExpression[callee.name='useRecordId'])"
const HAS_NO_KEY = ":not(:has(> JSXAttribute[name.name='key']))"
const A_KEY_FOR_EACH_RECORD = [
  {
    selector: `${RECORD_PAGE} JSXOpeningElement:matches([name.name=/Record$/], :has(JSXAttribute > JSXExpressionContainer > MemberExpression[property.name='data']))${HAS_NO_KEY}`,
    message: "Give this the record's id as its key, or a form left open on one record could save on the next (TBL-6).",
  },
  {
    selector: `${RECORD_PAGE} CallExpression[callee.name=/^use(State|Reducer|Ref)$/]`,
    message: "This would outlive the record, because the next one's page is the same component. Keep it in a component with a key (TBL-6).",
  },
]

// Every text is in the catalogues in frontend/src/locales/, so that none is left in English only (Decision 42).
// A string reads as words when it starts with a capital and a small letter, or has a space between words. A
// single word in small letters gets through, because it looks the same as an ID.
const WORDS = '/^[A-Z][a-z]|[A-Za-z,.] [A-Za-z]/'
// What reads as words and isn't text to translate, by name: the app's name, the name of someone without one (detail
// 26), the names of keys, HTTP headers and our own error, and errors meant for developers.
const NAMES =
  '/^(Accountable|Someone|ApiError|Content-Type|Bearer |Escape|Enter|Home|End|Arrow(Up|Down|Left|Right)|Meta.K|Control.K|Ctrl K|Ctrl)$/'
const FOR_DEVELOPERS = 'NewExpression[callee.name="Error"] *'
const USE_THE_CATALOGUES = 'Put this text in the catalogues in frontend/src/locales/, and find it with useText or t (Decision 42).'
const NO_TEXT_IN_CODE = [
  { selector: `JSXText[value=/[A-Za-z]/]:not([value=/^\\s*Accountable\\s*$/])`, message: USE_THE_CATALOGUES },
  {
    selector: `Literal[value=${WORDS}]:not([value=${NAMES}]):not(ImportDeclaration > *):not(TSLiteralType > *):not(${FOR_DEVELOPERS})`,
    message: USE_THE_CATALOGUES,
  },
  { selector: `TemplateElement[value.raw=${WORDS}]:not([value.raw=${NAMES}]):not(${FOR_DEVELOPERS})`, message: USE_THE_CATALOGUES },
]

export default defineConfig(
  // Claude Code's own worktrees are in .claude/worktrees/, and each checks its own code.
  globalIgnores([
    '**/dist/',
    '**/coverage/',
    'test-results/',
    'playwright-report/',
    'docs/',
    'course/',
    'community_contributions/',
    '.claude/worktrees/',
  ]),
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
  { rules: { 'no-restricted-syntax': ['error', NO_EMPTY_CATCH] } },
  // The next two take the place of the line above in their own files, so they repeat it.
  {
    files: ['e2e/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        NO_EMPTY_CATCH,
        { selector: `${KEY_PRESS} + ${KEY_PRESS}`, message: WAIT_FOR_THE_KEY },
        { selector: `${KEY_PRESS} + ${keyboard('type')}`, message: WAIT_FOR_THE_KEY },
        { selector: `${LOOP} > ${KEY_PRESS}`, message: WAIT_FOR_THE_KEY },
        { selector: `${LOOP} > BlockStatement > ${KEY_PRESS}:first-child:last-child`, message: WAIT_FOR_THE_KEY },
      ],
    },
  },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', 'frontend/src/test/**', 'frontend/src/locales/**'],
    rules: { 'no-restricted-syntax': ['error', NO_EMPTY_CATCH, ...A_KEY_FOR_EACH_RECORD, ...NO_TEXT_IN_CODE] },
  },
  // No function above a cyclomatic complexity of 15 (docs/STANDARDS.md).
  { rules: { complexity: ['error', 15] } },
  prettier,
)
