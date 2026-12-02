import type { LotacaoDoPastoConsultada, LotacaoParaATela, PastoNoCadastroDaLotacao } from '@central/aplicacao';
import { dataCurta, decimal, inteiro, nomeDaEpoca, percentual } from './exibicao.ts';
import { cabecasDoPasto, type TextosPorPasto } from './pastosDaTabela.ts';

const SEPARADOR = ';';
const QUEBRA = '\r\n';
const MARCA_DE_ORDEM_DOS_BYTES = '﻿';

const COLUNAS = [
  'Pasto',
  'Retiro',
  'Forrageira',
  'Cabeças',
  'AEE ha',
  'Suporte águas kg PV/ha',
  'Suporte seca kg PV/ha',
  'Carga kg PV/ha',
  'Carga ÷ suporte',
  'Saldo cab',
  'Recomendação do consultor',
];

function campo(texto: string): string {
  return /[";\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

function situacaoDoPasto(pasto: LotacaoDoPastoConsultada, cadastro: PastoNoCadastroDaLotacao | undefined): string {
  if (pasto.situacao === 'sem_parametros') return 'A revisar';
  const { lotacao } = pasto;
  switch (lotacao.situacao) {
    case 'vedado':
      return cadastro?.vedadoAte === undefined ? 'Vedado' : `Vedado até ${dataCurta(cadastro.vedadoAte)}`;
    case 'vazio':
      return 'Sem lote';
    case 'ocupado':
      return lotacao.relacao.situacao === 'calculada' ? percentual(lotacao.relacao.valor, 1) : 'sem suporte';
  }
}

function numerosDoPasto(pasto: LotacaoDoPastoConsultada): ReadonlyArray<string> {
  if (pasto.situacao === 'sem_parametros') return ['', '', '', '', ''];
  const { lotacao, suporteNasEpocas } = pasto;
  const ocupado = lotacao.situacao === 'ocupado';
  return [
    decimal(lotacao.areaEfetiva, 1),
    inteiro(suporteNasEpocas.nasAguas),
    inteiro(suporteNasEpocas.naSeca),
    ocupado ? inteiro(lotacao.carga.kgPvPorHa) : '',
    ocupado ? inteiro(lotacao.saldoEmCabecas.cabecas) : '',
  ];
}

function linhaDoPasto(
  pasto: LotacaoDoPastoConsultada,
  cadastro: PastoNoCadastroDaLotacao | undefined,
  recomendacao: string,
): ReadonlyArray<string> {
  const [area, aguas, seca, carga, saldo] = numerosDoPasto(pasto);
  const nomes = [pasto.nome, cadastro?.retiro.nome, cadastro?.forrageira?.nome, String(cabecasDoPasto(pasto))];
  return [...nomes, area, aguas, seca, carga, situacaoDoPasto(pasto, cadastro), saldo, recomendacao].map(
    (valor) => valor ?? '',
  );
}

export function planilhaDaLotacao(lotacao: LotacaoParaATela, textos: TextosPorPasto): string {
  const linhas = lotacao.pastos.map((pasto) =>
    linhaDoPasto(
      pasto,
      lotacao.cadastro.pastos.find((candidato) => candidato.pastoId === pasto.pastoId),
      textos[pasto.pastoId] ?? '',
    ),
  );
  return (
    MARCA_DE_ORDEM_DOS_BYTES +
    [COLUNAS, ...linhas].map((linha) => linha.map(campo).join(SEPARADOR)).join(QUEBRA) +
    QUEBRA
  );
}

export function nomeDaPlanilha(lotacao: LotacaoParaATela): string {
  return `lotacao-${nomeDaEpoca(lotacao.referencia.epoca).replace('á', 'a')}-${lotacao.referencia.dia}.csv`;
}

export function baixarPlanilha(nome: string, conteudo: string): void {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
  const ancora = document.createElement('a');
  ancora.href = endereco;
  ancora.download = nome;
  ancora.click();
  URL.revokeObjectURL(endereco);
}
