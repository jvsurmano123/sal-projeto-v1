import {
  criarDiaDaFazenda,
  ErroInterno,
  VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS,
  type ConteudoDoPadraoDocumental,
  type DocumentoDoPadraoDocumental,
  type TipoDePadraoDocumental,
} from '@central/dominio';
import { POPS, RECOMENDACOES, ROTEIRO_DE_VISITA, TRILHA } from './conteudosDosEditoresNaVersao1.ts';
import { METAS } from './conteudoDasMetasNaVersao1.ts';
import { ALERTAS, FATORES, MODELOS_SANITARIOS, SAUDE } from './conteudosDosPadroesNaVersao1.ts';

export const CONTEUDOS_DA_VERSAO_1_DOS_PADROES: ReadonlyArray<ConteudoDoPadraoDocumental> = [
  FATORES,
  MODELOS_SANITARIOS,
  METAS,
  ALERTAS,
  SAUDE,
  ROTEIRO_DE_VISITA,
  RECOMENDACOES,
  POPS,
  TRILHA,
];

function diaDaVersao1() {
  const dia = criarDiaDaFazenda('2026-12-01');
  if (!dia.ok) throw new ErroInterno('dia da versão 1 dos padrões inválido');
  return dia.valor;
}

export function padroesDocumentaisNaVersao1(): Partial<Record<TipoDePadraoDocumental, DocumentoDoPadraoDocumental>> {
  const vigenteDesde = diaDaVersao1();
  const versoesUsadas = { padroes: [], regra: VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS };
  return Object.fromEntries(
    CONTEUDOS_DA_VERSAO_1_DOS_PADROES.map((conteudo) => [
      conteudo.tipo,
      { versoes: [{ numero: 1, vigenteDesde, versoesUsadas, conteudo }], rascunho: null },
    ]),
  );
}
