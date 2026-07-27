// Настраивает lint-правила и архитектурные границы frontend-приложения.

import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      // Сохраняем baseline plugin v5; React Compiler diagnostics включаются отдельно.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['src/modules/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/directions/**'],
              message:
                'Core depends only on direction contracts; register implementations in app composition.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/modules/**', '@/directions/**'],
              message:
                'Shared cannot depend on business modules or product directions.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/directions/diagrams/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/directions/system-map/**',
                '@/directions/infrastructure/**',
                '@/directions/entity-details/**',
                '@/directions/ai-assistant/**',
                '@/directions/diagrams/block-presets/**',
                '@/directions/diagrams/canvas/**',
                '@/directions/diagrams/diagram-management/**',
                '@/directions/diagrams/editor/**',
                '@/directions/diagrams/patterns/**',
                '@/directions/diagrams/publishing/**',
                '@/directions/diagrams/public-viewer/**',
                '@/directions/diagrams/shell/**',
                '../block-presets/**',
                '../canvas/**',
                '../diagram-management/**',
                '../editor/**',
                '../patterns/**',
                '../publishing/**',
                '../public-viewer/**',
                '../shell/**',
                '../../block-presets/**',
                '../../canvas/**',
                '../../diagram-management/**',
                '../../editor/**',
                '../../patterns/**',
                '../../publishing/**',
                '../../public-viewer/**',
                '../../shell/**',
              ],
              message:
                'Diagrams core owns canonical contracts and cannot depend on feature or UI submodules.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/directions/diagrams/**/*.{ts,tsx}'],
    ignores: [
      'src/directions/diagrams/core/**/*.{ts,tsx}',
      'src/directions/diagrams/canvas/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/directions/system-map/**',
                '@/directions/infrastructure/**',
                '@/directions/entity-details/**',
                '@/directions/ai-assistant/**',
              ],
              message:
                'Product directions cannot import sibling directions; compose them in app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/directions/system-map/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/directions/diagrams/**',
                '@/directions/infrastructure/**',
                '@/directions/entity-details/**',
                '@/directions/ai-assistant/**',
              ],
              message:
                'Product directions cannot import sibling directions; compose them in app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/directions/diagrams/canvas/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/directions/system-map/**',
                '@/directions/infrastructure/**',
                '@/directions/entity-details/**',
                '@/directions/ai-assistant/**',
                '@/directions/diagrams/editor/**',
                '../editor/**',
                '../../editor/**',
                '../../../editor/**',
                '../../../../editor/**',
              ],
              message:
                'Canvas cannot depend on editor implementation; use canvas contracts and adapters.',
            },
          ],
        },
      ],
    },
  },
);
