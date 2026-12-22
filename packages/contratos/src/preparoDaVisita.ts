import {
  GRAVIDADES_DO_ALERTA,
  ORIGENS_DA_ACAO,
  roteiroDaVisita,
  SITUACOES_DA_ACAO,
  type PreparoLido,
  type RelatorioLido,
} from '@central/dominio';
import { z } from 'zod';
import { esquemaDaLinhaDaVisita } from './linhasDaGestao.ts';
import { esquemaDaEntregaDaVisita, esquemaDaLinhaDoRelatorioDaVisita } from './relatorioDaVisita.ts';
import { roteiroDaLinha } from './roteiroDaVisita.ts';
import { esquemaDosRoteirosPublicados } from './roteirosPublicados.ts';

export * from './relatorioDaVisita.ts';
export * from './roteirosPublicados.ts';

const textoOuNulo = z.string().nullable();
const pastos = z.array(z.object({ id: z.string(), nome: z.string() }));

const camposDaEntregue = {
  visitaId: z.string(),
  dia: z.string(),
  encerradaEm: z.string(),
  entregueEm: z.string(),
  versao: z.number().int().min(1),
};

const anterior = z.object({ visitaId: z.string(), encerradaEm: z.string() }).nullable().default(null);

const ultima = z.object({
  ...camposDaEntregue,
  resumo: z.string(),
  checkinEm: textoOuNulo,
  roteiroVersaoId: textoOuNulo,
  roteiro: roteiroDaLinha.nullable().catch(null),
});

const acaoDoPreparo = z.object({
  id: z.string(),
  titulo: z.string(),
  detalhe: z.string(),
  prazo: z.string(),
  responsavelId: z.string(),
  responsavel: z.string(),
  situacao: z.enum(SITUACOES_DA_ACAO),
  motivo: textoOuNulo,
  feitaEm: textoOuNulo,
  validadaEm: textoOuNulo,
});

const alerta = z.object({
  id: z.string(),
  titulo: z.string(),
  detalhe: z.string(),
  gravidade: z.enum(GRAVIDADES_DO_ALERTA),
  abertoEm: z.string(),
});

export const esquemaDoPreparoDaVisita: z.ZodType<PreparoLido> = z.object({
  fazendaId: z.string(),
  geradoEm: z.string(),
  ultima: ultima.nullable(),
  anterior,
  acoes: z.array(acaoDoPreparo),
  alertas: z.array(alerta),
  pastos,
  roteiros: esquemaDosRoteirosPublicados,
});

const foto = z.object({
  id: z.string(),
  eventoId: z.string(),
  tipoDoEvento: z.string(),
  itemId: textoOuNulo,
  caminho: z.string(),
});

const acaoDaFazenda = z.object({
  id: z.string(),
  titulo: z.string(),
  prazo: z.string(),
  responsavelId: z.string(),
  situacao: z.enum(SITUACOES_DA_ACAO),
  origem: z.enum(ORIGENS_DA_ACAO),
  origemId: textoOuNulo,
  validadaEm: textoOuNulo,
  criadaEm: textoOuNulo,
});

export const esquemaDasFontesDoRelatorio = z
  .object({
    visita: esquemaDaLinhaDaVisita,
    relatorio: esquemaDaLinhaDoRelatorioDaVisita.nullable(),
    fotos: z.array(foto),
    acoes: z.array(acaoDaFazenda),
    pastos,
    nomes: z.array(z.object({ usuarioId: z.string(), nome: z.string() })),
    ultimaEntregue: z.object(camposDaEntregue).nullable(),
    anterior,
    roteiros: esquemaDosRoteirosPublicados,
    entregas: z.array(esquemaDaEntregaDaVisita),
  })
  .transform(({ relatorio, roteiros, entregas, ...lidas }): RelatorioLido => ({
    fontes: {
      ...lidas,
      guardado: relatorio,
      roteiro: roteiroDaVisita(lidas.visita, roteiros, Date.parse(lidas.visita.checkoutEm ?? lidas.visita.dia)),
    },
    entregas: entregas.toSorted((uma, outra) => outra.versao - uma.versao),
  }));
