// @ts-check
import eslint from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'eslint.config.mjs',
      'dist/',
      'docs/',
      'openspec/ecosystem/tools/',
      'node_modules/',
      'scripts/',
      'jest.config.js',
      'jest.config.ts',
      'jest.config.d.ts',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      ecmaVersion: 5,
      sourceType: 'module',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      '@typescript-eslint/no-unsafe-assignment': 'warn',
      '@typescript-eslint/no-unsafe-call': 'warn',
      '@typescript-eslint/no-unsafe-member-access': 'warn',
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // Código de la app (los e2e pueden armar SQL de inspección con nombres de tabla).
    files: ['src/**/*.ts'],
    rules: {
      // SQL crudo solo con las plantillas parametrizadas `$queryRaw`/`$executeRaw`.
      'no-restricted-properties': [
        'error',
        {
          property: '$queryRawUnsafe',
          message: 'Usar $queryRaw con plantilla (parámetros enlazados).',
        },
        {
          property: '$executeRawUnsafe',
          message: 'Usar $executeRaw con plantilla (parámetros enlazados).',
        },
      ],
    },
  },
);
