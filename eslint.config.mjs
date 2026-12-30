import js from '@eslint/js';
import globals from 'globals';
export default [
  {
    ignores: [
      'web/**',
      '**/* 2.*',
      '**/node_modules/**',
      '**/dist/**',
      '**/.expo/**',
      '**/android/**',
      '**/ios/**',
    ],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^[_A-Z]', varsIgnorePattern: '^[A-Z_]' }],
    },
  },
];
