import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['out', 'dist', 'dist-web', 'test-results', 'playwright-report'] },
  ...tseslint.configs.strict,
  { files: ['src/renderer/**', 'src/web/**', 'src/desktop/**'], ...reactHooks.configs.flat.recommended },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
  {
    // The rules of the counter must run anywhere: no Electron, React, Node or browser parts.
    files: ['src/core/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{ regex: '^(?!\\./)', message: 'src/core only imports from src/core.' }] }] },
  },
)
