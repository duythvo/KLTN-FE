import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // UI_RULES §3: one icon per action, no "AI" icons — see src/constants/icons.ts
      'no-restricted-imports': ['error', {
        paths: [{
          name: 'lucide-react',
          importNames: ['Edit', 'Edit2', 'Edit3', 'FilePenLine', 'TriangleAlert', 'RotateCw', 'Users2', 'FileUp', 'Library',
            'Sparkles', 'Wand', 'Wand2', 'Bot', 'Brain', 'BrainCircuit', 'Stars', 'Zap', 'Cpu', 'Atom'],
          message: 'Dùng icon chuẩn trong src/constants/icons.ts (Sửa: Pencil, Cảnh báo: AlertTriangle, Làm mới: RefreshCw, Tải lên: Upload, Người dùng: Users, Thư viện: BookOpen).',
        }],
      }],
    },
  },
])
