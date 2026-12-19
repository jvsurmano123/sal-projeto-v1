import { TIPOS_DA_BUSCA_NA_CENTRAL } from '@central/dominio';
import { z } from 'zod';

const LIMITE_DA_BUSCA_DO_AGENTE = 50;
const TAMANHO_MAXIMO_DO_TERMO = 120;

export const esquemaSemEntrada = z.strictObject({});

export type SemEntrada = z.infer<typeof esquemaSemEntrada>;

export const esquemaDeBuscarPeloAgente = z.strictObject({
  termo: z.string().trim().min(1).max(TAMANHO_MAXIMO_DO_TERMO).describe('Parte do nome do que se procura'),
  tipos: z
    .array(z.enum(TIPOS_DA_BUSCA_NA_CENTRAL))
    .min(1)
    .default([...TIPOS_DA_BUSCA_NA_CENTRAL])
    .describe('O que procurar: cliente, fazenda, lote, pasto, entrega ou documento'),
  fazendaId: z.uuid().optional().describe('Só dentro desta fazenda'),
  limite: z.number().int().min(1).max(LIMITE_DA_BUSCA_DO_AGENTE).default(LIMITE_DA_BUSCA_DO_AGENTE),
});

export type BuscarPeloAgente = z.infer<typeof esquemaDeBuscarPeloAgente>;

export const esquemaDaFazendaDoAgente = z
  .object({
    id: z.string().min(1),
    nome: z.string(),
    municipio: z.string().nullable(),
    uf: z.string().nullable(),
    ativa: z.boolean(),
    cliente_id: z.string().min(1),
    cliente: z.object({ nome: z.string() }).nullable(),
  })
  .transform((linha) => ({
    id: linha.id,
    nome: linha.nome,
    municipio: linha.municipio,
    uf: linha.uf,
    ativa: linha.ativa,
    clienteId: linha.cliente_id,
    cliente: linha.cliente?.nome ?? null,
  }));

export type FazendaDoAgente = z.infer<typeof esquemaDaFazendaDoAgente>;

export const esquemaDaChamadaDoAgente = z.strictObject({
  usuarioId: z.uuid(),
  clienteOauthId: z.uuid(),
  sessaoId: z.uuid(),
  ferramenta: z.string().min(1),
  fazendaId: z.uuid().nullable(),
  requisicaoId: z.string().min(1),
  resultado: z.string().min(1),
});

export type ChamadaDoAgente = z.infer<typeof esquemaDaChamadaDoAgente>;

const NOME_NO_BANCO = z.string().regex(/^[a-z_][a-z0-9_]{0,62}$/);
const LIMITE_DA_CONSULTA = 500;
const LIMITE_PADRAO_DA_CONSULTA = 100;
const MAXIMO_DE_FILTROS = 20;
const TAMANHO_MAXIMO_DAS_COLUNAS = 500;

const valorDoFiltro = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
  z.array(z.union([z.string(), z.number()])),
]);

export const esquemaDeListarDados = z.strictObject({
  filtro: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .optional()
    .describe('Parte do nome. Sem filtro, vêm só os nomes; com filtro, vêm as colunas e os parâmetros'),
});

export type ListarDados = z.infer<typeof esquemaDeListarDados>;

export const esquemaDeConsultarDados = z.strictObject({
  tabela: NOME_NO_BANCO.describe('Tabela ou visão do schema central (veja listar_dados)'),
  colunas: z
    .string()
    .regex(/^[a-zA-Z0-9_,()*:!.\s-]+$/)
    .max(TAMANHO_MAXIMO_DAS_COLUNAS)
    .default('*')
    .describe('Colunas no formato do PostgREST, por exemplo "id, nome, cliente(nome)"'),
  filtros: z
    .array(
      z.strictObject({
        coluna: NOME_NO_BANCO,
        operador: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'in', 'is']),
        valor: valorDoFiltro,
      }),
    )
    .max(MAXIMO_DE_FILTROS)
    .default([]),
  ordem: z.strictObject({ coluna: NOME_NO_BANCO, crescente: z.boolean().default(true) }).optional(),
  limite: z.number().int().min(1).max(LIMITE_DA_CONSULTA).default(LIMITE_PADRAO_DA_CONSULTA),
  deslocamento: z.number().int().min(0).default(0),
});

export type ConsultarDados = z.infer<typeof esquemaDeConsultarDados>;

export const esquemaDeChamarFuncaoDoBanco = z.strictObject({
  funcao: NOME_NO_BANCO.describe('Função (RPC) do schema central (veja listar_dados)'),
  argumentos: z
    .record(z.string(), z.json())
    .default({})
    .describe('Argumentos pelo nome, por exemplo { "p_fazenda_id": "…" }'),
});

export type ChamarFuncaoDoBanco = z.infer<typeof esquemaDeChamarFuncaoDoBanco>;

const esquemaDaPropriedadeNoOpenApi = z.looseObject({ type: z.string().optional(), format: z.string().optional() });

export const esquemaDoOpenApiDoBanco = z.looseObject({
  definitions: z
    .record(z.string(), z.looseObject({ properties: z.record(z.string(), esquemaDaPropriedadeNoOpenApi).default({}) }))
    .default({}),
  paths: z.record(z.string(), z.unknown()).default({}),
});

export type OpenApiDoBanco = z.infer<typeof esquemaDoOpenApiDoBanco>;

export const esquemaDaFuncaoNoOpenApi = z.looseObject({
  post: z
    .looseObject({
      parameters: z
        .array(
          z.looseObject({
            schema: z
              .looseObject({
                properties: z.record(z.string(), esquemaDaPropriedadeNoOpenApi).default({}),
                required: z.array(z.string()).default([]),
              })
              .optional(),
          }),
        )
        .default([]),
    })
    .optional(),
});
