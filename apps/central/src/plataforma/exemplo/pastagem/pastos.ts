import type { PastoDaTelaDePastagem, PontoDoPoligonoDaTelaDePastagem } from '@central/aplicacao';
import { LINHAS_DA_SEDE, type LinhaDePasto } from './linhasDePastos.ts';
import { LINHAS_DAS_OUTRAS } from './linhasDasOutrasAreas.ts';

const VERTICES: readonly (readonly PontoDoPoligonoDaTelaDePastagem[])[] = [
  [
    [0, 0],
    [25, 1],
    [50, 0],
    [75, 3],
    [100, 0],
  ],
  [
    [3, 22],
    [26, 21],
    [50, 24],
    [76, 22],
    [100, 26],
  ],
  [
    [2, 44],
    [28, 46],
    [51, 45],
    [77, 47],
    [100, 45],
  ],
  [
    [4, 64],
    [29, 64],
    [52, 64],
    [78, 64],
    [100, 64],
  ],
];

function poligonoDaCelula(linha: number, coluna: number): PastoDaTelaDePastagem['poligono'] {
  const ponto = (l: number, c: number): PontoDoPoligonoDaTelaDePastagem => VERTICES[l]?.[c] ?? [0, 0];
  return [ponto(linha, coluna), ponto(linha, coluna + 1), ponto(linha + 1, coluna + 1), ponto(linha + 1, coluna)];
}

const LINHAS: readonly LinhaDePasto[] = [...LINHAS_DA_SEDE, ...LINHAS_DAS_OUTRAS];

export const PASTOS_DE_EXEMPLO: readonly PastoDaTelaDePastagem[] = LINHAS.map((linha) => ({
  id: linha.id,
  nome: linha.nome,
  retiro: linha.retiro,
  areaHa: linha.areaHa,
  areaEfetivaHa: Math.round((linha.areaHa * linha.aee) / 100),
  capim: linha.capim,
  perfilDeCrescimento: linha.perfil,
  lote: linha.lote,
  cabecas: linha.cabecas,
  capacidadeUa: linha.capacidadeUa,
  lotacaoUaHa: linha.lotacao,
  suporteUaHa: linha.suporte,
  semPesagem: linha.estimado === 'sim' ? 'sim' : 'nao',
  vedadoHaDias: linha.vedado ?? null,
  ocupadoHaDias: linha.ocupado,
  cochos: linha.cochos,
  condicao: linha.condicao,
  nivelDeInfestacao: linha.infestacao,
  perfilDeInvasoras: linha.invasoras,
  aguada: linha.aguada,
  cerca: linha.cerca,
  condicaoDaCerca: linha.condicaoDaCerca,
  poligono: poligonoDaCelula(linha.celula[0], linha.celula[1]),
}));
