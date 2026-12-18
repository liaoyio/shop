import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist/**', '.wrangler/**', '.tanstack/**', 'src/routeTree.gen.ts', 'node_modules/**', 'test-results/**', 'playwright-report/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    }
  }
)
