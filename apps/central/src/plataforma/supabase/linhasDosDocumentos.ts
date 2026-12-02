import {
  criarDiaDaFazenda,
  falha,
  sucesso,
  type DocumentoVersionado,
  type RecomendacaoDaLotacao,
  type Resultado,
  type TipoDePadrao,
  type VersaoDePadraoUsada,
  type VersaoPublicada,
} from '@central/dominio';
import { converterTodas, LINHA_INVALIDA, type LinhaInvalida } from './respostaDaLeitura';

export const COLUNAS_DO_DOCUMENTO = `id,
  documento_versao!documento_versao_documento_id_fk (id, numero, estado, vigente_desde, padrao_versoes, regra_versao)`;

export type LinhaDaVersaoDoDocumento = {
  readonly id: string;
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly padrao_versoes: unknown;
  readonly regra_versao: string | null;
};

export const COLUNAS_DA_RECOMENDACAO_DA_LOTACAO = 'documento_versao_id, pasto_id, texto';

export type LinhaDaRecomendacaoDaLotacao = {
  readonly documento_versao_id: string;
  readonly pasto_id: string | null;
  readonly texto: string;
};

const TIPOS_DE_PADRAO: ReadonlyArray<TipoDePadrao> = ['categorias', 'forrageiras', 'parametros_manejo'];

const REGRA_DA_VERSAO = /^(\d+)(?:\.\d+){0,2}$/;

function regraDaLinha(regraVersao: string | null): number | undefined {
  const regra = REGRA_DA_VERSAO.exec(regraVersao ?? '')?.[1];
  return regra === undefined ? undefined : Number(regra);
}

function padroesDaLinha(padraoVersoes: unknown): ReadonlyArray<VersaoDePadraoUsada> | undefined {
  if (typeof padraoVersoes !== 'object' || padraoVersoes === null || Array.isArray(padraoVersoes)) {
    return undefined;
  }
  const usados: VersaoDePadraoUsada[] = [];
  for (const [chave, numero] of Object.entries(padraoVersoes)) {
    const tipo = TIPOS_DE_PADRAO.find((conhecido) => conhecido === chave);
    if (tipo === undefined || typeof numero !== 'number') return undefined;
    usados.push({ tipo, numero });
  }
  return usados;
}

function versaoPublicadaDaLinha<C>(
  linha: LinhaDaVersaoDoDocumento,
  conteudos: ReadonlyMap<string, C>,
): Resultado<VersaoPublicada<C>, LinhaInvalida> {
  const vigenteDesde = criarDiaDaFazenda(linha.vigente_desde ?? '');
  const padroes = padroesDaLinha(linha.padrao_versoes);
  const regra = regraDaLinha(linha.regra_versao);
  const conteudo = conteudos.get(linha.id);
  if (!vigenteDesde.ok || padroes === undefined || regra === undefined || conteudo === undefined) {
    return falha(LINHA_INVALIDA);
  }
  return sucesso({
    numero: linha.numero,
    conteudo,
    vigenteDesde: vigenteDesde.valor,
    versoesUsadas: { padroes, regra },
  });
}

export function documentoVersionadoDasLinhas<C>(
  linhas: ReadonlyArray<LinhaDaVersaoDoDocumento>,
  conteudos: ReadonlyMap<string, C>,
): Resultado<DocumentoVersionado<C> | undefined, LinhaInvalida> {
  if (linhas.length === 0) {
    return sucesso(undefined);
  }
  const ordenadas = [...linhas].sort((a, b) => a.numero - b.numero);
  const publicadas = converterTodas(
    ordenadas.filter((linha) => linha.estado === 'publicada'),
    (linha) => versaoPublicadaDaLinha(linha, conteudos),
  );
  if (!publicadas.ok) return publicadas;
  const baseadoNa = publicadas.valor.at(-1)?.numero ?? null;
  const emEdicao = ordenadas.findLast((linha) => linha.estado !== 'publicada' && linha.numero > (baseadoNa ?? 0));
  const conteudoEmEdicao = emEdicao === undefined ? undefined : conteudos.get(emEdicao.id);
  if (emEdicao !== undefined && conteudoEmEdicao === undefined) return falha(LINHA_INVALIDA);
  return sucesso({
    versoes: publicadas.valor,
    rascunho: conteudoEmEdicao === undefined ? null : { conteudo: conteudoEmEdicao, baseadoNa },
  });
}

export function recomendacoesDasLinhas(
  versaoIds: ReadonlyArray<string>,
  linhas: ReadonlyArray<LinhaDaRecomendacaoDaLotacao>,
): ReadonlyMap<string, RecomendacaoDaLotacao> {
  const porVersao = new Map<string, RecomendacaoDaLotacao>(versaoIds.map((id) => [id, { geral: '', porPasto: [] }]));
  for (const linha of linhas) {
    const atual = porVersao.get(linha.documento_versao_id) ?? { geral: '', porPasto: [] };
    porVersao.set(
      linha.documento_versao_id,
      linha.pasto_id === null
        ? { ...atual, geral: linha.texto }
        : { ...atual, porPasto: [...atual.porPasto, { pastoId: linha.pasto_id, texto: linha.texto }] },
    );
  }
  return porVersao;
}
