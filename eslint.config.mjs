// @ts-check

import tseslint from 'typescript-eslint'
import jseslint from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'

export default [
  {
    ignores: ['**/build/**', '**/dist/**', '**/docs/**', 'webpack.config.js', 'jest.config.cjs', '**/*.mjs'],
  },
  // syntax rules
  jseslint.configs.recommended,
  ...tseslint.configs.recommended,
  // code style rules
  stylistic.configs['recommended'],
  stylistic.configs.customize({
    indent: 2,
    braceStyle: '1tbs',
    quotes: 'single',
    semi: false,
    commaDangle: 'only-multiline',
  }),
  {
    rules: {
      '@stylistic/list-style': 'off',
      '@stylistic/array-bracket-spacing': ['error', 'never'],
      '@stylistic/object-curly-spacing': ['error', 'always'],
      '@stylistic/operator-linebreak': ['error', 'before', { overrides: { '=': 'ignore' } }],
      '@stylistic/type-generic-spacing': 'off',
    },
  },
  {
    rules: {
      '@stylistic/space-before-function-paren': ['error', { anonymous: 'always', asyncArrow: 'always', named: 'always' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn', // or "error"
        {
          'argsIgnorePattern': '^_',
          'varsIgnorePattern': '^_',
          'caughtErrorsIgnorePattern': '^_'
        }
      ]
    },
  },
]
