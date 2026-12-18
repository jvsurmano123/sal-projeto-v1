import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

const CENTRAL = ['packages/**/*.{ts,tsx}', 'apps/central/**/*.{ts,tsx}', 'supabase/functions/**/*.ts']
const DOMINIO = ['packages/dominio/**/*.ts']
const APLICACAO = ['packages/aplicacao/**/*.ts']
const CONTRATOS = ['packages/contratos/**/*.ts']
const SERVIDOR = ['supabase/functions/**/*.ts']
const TELAS = ['apps/central/**/*.{ts,tsx}', 'packages/ui/**/*.{ts,tsx}']
const PLATAFORMA_DO_APP = ['apps/central/src/plataforma/**']
const ADAPTADORES_DO_SERVIDOR = ['supabase/functions/_compartilhado/adaptadores/**']
const TESTES = ['packages/**/*.test.{ts,tsx}', 'apps/central/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts']
const CONFIGURACOES_COM_DEFAULT = [
  'apps/central/*.config.ts',
  'packages/*/*.config.ts',
  'packages/ui/.storybook/*.ts',
  'packages/ui/src/**/*.stories.tsx',
]
const CONVERSOES_DE_TIPO = [
  'packages/dominio/src/compartilhado/marca.ts',
  'packages/contratos/src/campo/versaoDoPayload.ts',
]
const RELOGIO_E_IDS = [
  'apps/central/src/plataforma/relogio.ts',
  'apps/central/src/plataforma/ids.ts',
  'supabase/functions/_compartilhado/adaptadores/relogio.ts',
  'supabase/functions/_compartilhado/adaptadores/ids.ts',
]

const ENVELOPE_DA_RESPOSTA = [
  'packages/contratos/src/respostaDaFuncao.ts',
  'supabase/functions/_compartilhado/resposta.ts',
  'supabase/functions/**/*.test.ts',
]
const ESCRITOR_DE_LOG_DO_SERVIDOR = ['supabase/functions/_compartilhado/adaptadores/escritorDeLogNoConsole*.ts']
const SERVIDOR_DE_BAIXO_NIVEL_DO_MCP = ['supabase/functions/mcp/servidorMcp.ts']

const NOMES_VAZIOS = ['dados', 'info', 'tmp', 'obj', 'item2', 'helper', 'utils', 'manager', 'service', 'qtd', 'lt', 'cab']

const SEM_EXPORTACAO_DEFAULT = [
  { selector: 'ExportDefaultDeclaration', message: 'ENG-044: use exportação nomeada.' },
  { selector: "ExportSpecifier[exported.name='default']", message: 'ENG-044: use exportação nomeada.' },
]

const SEM_FLAG_BOOLEANA = [
  {
    selector: ":function > Identifier[typeAnnotation.typeAnnotation.type='TSBooleanKeyword']",
    message: 'ENG-229: troque o parâmetro booleano por duas funções ou por uma união de literais.',
  },
  {
    selector: ":function > AssignmentPattern > Identifier[typeAnnotation.typeAnnotation.type='TSBooleanKeyword']",
    message: 'ENG-229: troque o parâmetro booleano por duas funções ou por uma união de literais.',
  },
  {
    selector: ':function > AssignmentPattern[right.type="Literal"][right.raw=/^(true|false)$/]',
    message: 'ENG-229: troque o parâmetro booleano por duas funções ou por uma união de literais.',
  },
  {
    selector:
      ":function > :matches(Identifier, ObjectPattern) > TSTypeAnnotation > TSTypeLiteral > TSPropertySignature[typeAnnotation.typeAnnotation.type='TSBooleanKeyword']",
    message: 'ENG-229: troque a opção booleana por uma união de literais com nome.',
  },
]

const SEM_RELOGIO_DIRETO = [
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: 'ENG-216: a hora atual vem da porta Relogio.',
  },
]

const PROPRIEDADES_DE_RELOGIO_E_ID = [
  { object: 'Date', property: 'now', message: 'ENG-216: a hora atual vem da porta Relogio.' },
  { object: 'crypto', property: 'randomUUID', message: 'ENG-216: ids novos vêm da porta GeradorDeId.' },
  { object: 'Math', property: 'random', message: 'ENG-023: aleatoriedade chega por parâmetro.' },
]

const CAMINHO_INTERNO_DE_PACOTE = {
  group: ['@central/*/src', '@central/*/src/**', '@central/*/*', '!@central/*/testes', '!@central/aplicacao/conferencia'],
  message: 'ENG-014: importe só pelo index.ts do pacote (@central/<pacote>).',
}

const BIBLIOTECAS_DE_ID = {
  group: ['uuid', 'uuid/*', 'uuidv7', 'nanoid', 'nanoid/*'],
  message: 'ENG-216: ids novos vêm da porta GeradorDeId.',
}

const PLATAFORMA_FORA_DO_ADAPTADOR = {
  group: ['@supabase/*', 'dexie', 'dexie/*'],
  message: 'ENG-015: Supabase e banco local só no adaptador de plataforma.',
}

const plataformaNoNucleo = (pacotesPermitidos) => ({
  group: [
    'react',
    'react/*',
    'react-dom',
    'react-dom/*',
    '@supabase/*',
    'dexie',
    'dexie/*',
    'zod',
    'zod/*',
    'node:*',
    '@central/*',
    ...pacotesPermitidos.map((pacote) => `!${pacote}`),
  ],
  message: 'ENG-011: o núcleo não importa plataforma nem outro pacote.',
})

const GLOBAIS_DE_PLATAFORMA = ['Deno', 'window', 'document', 'localStorage', 'sessionStorage', 'fetch', 'indexedDB'].map(
  (nome) => ({ name: nome, message: `ENG-011: ${nome} só existe no adaptador de plataforma.` }),
)

const limitarTamanho = ({ linhasPorFuncao, complexidade }) => ({
  'max-lines-per-function': ['error', { max: linhasPorFuncao, skipBlankLines: true, skipComments: true }],
  complexity: ['error', complexidade],
  'max-params': ['error', 3],
  'max-depth': ['error', 3],
  'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
})

export default defineConfig([
  globalIgnores(['dist', 'packages/contratos/src/banco.gerado.ts']),
  {
    files: ['**/*.{ts,tsx}'],
    ignores: CENTRAL,
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: CENTRAL,
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-check': true, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      'id-denylist': ['error', ...NOMES_VAZIOS],
      'no-else-return': ['error', { allowElseIf: false }],
      'no-param-reassign': ['error', { props: true }],
      'prefer-const': 'error',
      'no-restricted-syntax': ['error', ...SEM_EXPORTACAO_DEFAULT, ...SEM_FLAG_BOOLEANA, ...SEM_RELOGIO_DIRETO],
      'no-restricted-properties': ['error', ...PROPRIEDADES_DE_RELOGIO_E_ID],
      'no-restricted-imports': ['error', { patterns: [CAMINHO_INTERNO_DE_PACOTE, BIBLIOTECAS_DE_ID] }],
      ...limitarTamanho({ linhasPorFuncao: 30, complexidade: 8 }),
    },
  },
  {
    files: TELAS,
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: limitarTamanho({ linhasPorFuncao: 60, complexidade: 10 }),
  },
  {
    files: [...DOMINIO, ...APLICACAO],
    rules: {
      '@typescript-eslint/no-magic-numbers': [
        'error',
        { ignore: [0, 1, -1], ignoreNumericLiteralTypes: true, ignoreReadonlyClassProperties: true, ignoreTypeIndexes: true },
      ],
      'no-restricted-globals': ['error', ...GLOBAIS_DE_PLATAFORMA],
    },
  },
  {
    files: DOMINIO,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [CAMINHO_INTERNO_DE_PACOTE, BIBLIOTECAS_DE_ID, plataformaNoNucleo([])] },
      ],
    },
  },
  {
    files: APLICACAO,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [CAMINHO_INTERNO_DE_PACOTE, BIBLIOTECAS_DE_ID, plataformaNoNucleo(['@central/dominio'])] },
      ],
    },
  },
  {
    files: [...CONTRATOS, ...TELAS, ...SERVIDOR],
    ignores: [...PLATAFORMA_DO_APP, ...ADAPTADORES_DO_SERVIDOR],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [CAMINHO_INTERNO_DE_PACOTE, BIBLIOTECAS_DE_ID, PLATAFORMA_FORA_DO_ADAPTADOR] },
      ],
    },
  },
  {
    files: RELOGIO_E_IDS,
    rules: {
      'no-restricted-syntax': ['error', ...SEM_EXPORTACAO_DEFAULT, ...SEM_FLAG_BOOLEANA],
      'no-restricted-properties': 'off',
      'no-restricted-imports': ['error', { patterns: [CAMINHO_INTERNO_DE_PACOTE] }],
    },
  },
  {
    files: SERVIDOR,
    ignores: ESCRITOR_DE_LOG_DO_SERVIDOR,
    rules: { 'no-console': 'error' },
  },
  {
    files: ENVELOPE_DA_RESPOSTA,
    rules: { 'id-denylist': ['error', ...NOMES_VAZIOS.filter((nome) => nome !== 'dados')] },
  },
  {
    files: CONFIGURACOES_COM_DEFAULT,
    rules: {
      'no-restricted-syntax': ['error', ...SEM_FLAG_BOOLEANA, ...SEM_RELOGIO_DIRETO],
    },
  },
  {
    files: CONVERSOES_DE_TIPO,
    rules: {
      '@typescript-eslint/consistent-type-assertions': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: SERVIDOR_DE_BAIXO_NIVEL_DO_MCP,
    rules: {
      '@typescript-eslint/no-deprecated': 'off',
    },
  },
  {
    files: TESTES,
    rules: {
      '@typescript-eslint/no-magic-numbers': 'off',
      'max-lines-per-function': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 10],
    },
  },
])
