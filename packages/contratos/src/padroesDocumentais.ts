import {
  BLOCOS_DO_POP,
  ESTADOS_DA_FAIXA,
  GRAVIDADES_DO_ALERTA_PADRAO,
  GRUPOS_DE_INDICADOR,
  SIM_OU_NAO,
  TIPOS_DE_PADRAO_DOCUMENTAL,
} from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';
import { medidaDoItemDoRoteiro } from './medidaDoRoteiro.ts';

const TAMANHO_DO_TEXTO = 2000;
const ITENS_POR_LISTA = 300;
const PESO_MAXIMO = 1000;
const ESCORE_MAXIMO = 9;

const id = z.string().trim().min(1).max(80);
const texto = z.string().max(TAMANHO_DO_TEXTO);
const lista = <T extends z.ZodType>(item: T) => z.array(item).max(ITENS_POR_LISTA);
const tempo = z.strictObject({ rotulo: texto, horas: texto });

const fatores = z.strictObject({
  tipo: z.literal('fatores'),
  fatores: lista(
    z.strictObject({ escore: z.number().int().min(1).max(ESCORE_MAXIMO), rotulo: texto, fator: decimal(2, 10) }),
  ),
  tolerancias: lista(
    z.strictObject({
      id,
      suplemento: texto,
      minimo: decimal(0, 100_000),
      maximo: decimal(0, 100_000),
      observacao: texto,
    }),
  ),
});

const modelosSanitarios = z.strictObject({
  tipo: z.literal('modelos_sanitarios'),
  itens: lista(z.strictObject({ id, procedimento: texto, publico: texto, meses: texto, obrigatoriedade: texto })),
});

const metas = z.strictObject({
  tipo: z.literal('metas'),
  indicadores: lista(
    z.strictObject({
      id,
      nome: texto,
      unidade: texto,
      logica: texto,
      grupo: z.enum(GRUPOS_DE_INDICADOR),
      faixas: lista(
        z.strictObject({ estado: z.enum(ESTADOS_DA_FAIXA), texto, peso: z.number().int().min(0).max(PESO_MAXIMO) }),
      ),
    }),
  ),
});

const alertas = z.strictObject({
  tipo: z.literal('alertas'),
  itens: lista(
    z.strictObject({ id, alerta: texto, limite: texto, gravidade: z.enum(GRAVIDADES_DO_ALERTA_PADRAO), prazo: texto }),
  ),
});

const saude = z.strictObject({
  tipo: z.literal('saude'),
  pesos: lista(z.strictObject({ id, rotulo: texto, percentual: decimal(0, 101), restricao: texto })),
  faixas: z.strictObject({ verde: decimal(0, 101), amarelo: decimal(0, 101) }).optional(),
  parametros: z
    .strictObject({
      alertaCritico: decimal(0, 101),
      alertaDeAtencao: decimal(0, 101),
      diasDeLancamentoEmDia: decimal(0, 366),
      diasSemLancamentoZeramARotina: decimal(0, 366),
      acaoVencida: decimal(0, 101),
    })
    .optional(),
  tempos: lista(tempo),
  capacidades: lista(tempo),
});

const itemDoRoteiro = z.strictObject({
  id,
  pergunta: texto,
  tipo: texto,
  detalheDoTipo: texto,
  marca: texto,
  sugereAcao: z.enum(SIM_OU_NAO),
  fotoObrigatoria: z.enum(SIM_OU_NAO),
  recomendacaoLigada: texto,
  medida: medidaDoItemDoRoteiro.nullable().optional(),
});

const roteiro = z.strictObject({
  tipo: z.literal('roteiro_visita'),
  tiposDeResposta: lista(texto).default([]),
  secoes: lista(z.strictObject({ id, titulo: texto, itens: lista(itemDoRoteiro) })),
});

export const esquemaDoRoteiroDeVisita = roteiro;

const recomendacoes = z.strictObject({
  tipo: z.literal('recomendacoes'),
  itens: lista(z.strictObject({ id, titulo: texto, area: texto, gatilho: texto, texto })),
});

const blocoDoPop = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal(BLOCOS_DO_POP[0]), texto }),
  z.strictObject({ tipo: z.literal(BLOCOS_DO_POP[1]), texto, foto: texto }),
  z.strictObject({ tipo: z.literal(BLOCOS_DO_POP[2]), texto }),
]);

const pops = z.strictObject({
  tipo: z.literal('pops'),
  pops: lista(
    z.strictObject({
      codigo: id,
      titulo: texto,
      blocos: lista(blocoDoPop),
      moduloDoCampo: texto,
      quemVe: lista(texto),
      midia: texto,
      vinculo: texto,
      telas: lista(z.string().trim().min(1).max(200)).optional(),
    }),
  ),
});

const trilha = z.strictObject({
  tipo: z.literal('trilha'),
  artigos: lista(z.strictObject({ id, titulo: texto, trilha: texto, publico: texto })),
});

export const esquemaDoConteudoDoPadraoDocumental = z.discriminatedUnion('tipo', [
  fatores,
  modelosSanitarios,
  metas,
  alertas,
  saude,
  roteiro,
  recomendacoes,
  pops,
  trilha,
]);

export const esquemaDoTipoDePadraoDocumental = z.enum(TIPOS_DE_PADRAO_DOCUMENTAL);

export const esquemaDoPedidoDoPadraoDocumental = z.discriminatedUnion('acao', [
  z.strictObject({ acao: z.literal('salvar_rascunho'), conteudo: esquemaDoConteudoDoPadraoDocumental }),
  z.strictObject({ acao: z.literal('publicar'), tipo: esquemaDoTipoDePadraoDocumental, fuso: z.string().min(1) }),
]);

export const esquemaDaRespostaDoPadraoDocumental = z.strictObject({
  tipo: esquemaDoTipoDePadraoDocumental,
  versaoVigente: z.number().int().min(1).nullable(),
  baseadoNa: z.number().int().min(1).nullable(),
});

export type PedidoDoPadraoDocumental = z.infer<typeof esquemaDoPedidoDoPadraoDocumental>;
export type RespostaDoPadraoDocumental = z.infer<typeof esquemaDaRespostaDoPadraoDocumental>;
