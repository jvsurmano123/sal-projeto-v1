import type { FaixaDaLotacao, FazendaNaLotacao, LotacaoNaEntrega, PastoNaEntrega } from '@central/aplicacao';
import { escreverCaixaDeTexto, escreverParagrafo, escreverTituloDaPagina, pular } from './blocosDoPdf.ts';
import { corDoToken, type TokenDaEntrega } from './coresDaEntrega.ts';
import { escreverIndicadores } from './indicadoresDoPdf.ts';
import { comOrigem, formatarDia, formatarNumero, formatarPercentual, SEM_VALOR } from './formatos.ts';
import { LARGURA_UTIL, type Folha } from './folhaDoPdf.ts';
import type { Icone } from './iconesDaEntrega.ts';
import { desenharTabela, type Celula, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

const TAMANHO_DO_ICONE = 9.5;
const RESPIRO = 18;
const EPOCAS = { aguas: 'águas', seca: 'seca' } as const;

const FAIXAS: Readonly<
  Record<FaixaDaLotacao, { palavra: string; frase: string; token: TokenDaEntrega; forma: Icone['forma'] }>
> = {
  dentro_do_suporte: { palavra: 'Dentro', frase: 'Dentro do suporte', token: '--status-ok', forma: 'certo' },
  atencao: { palavra: 'Atenção', frase: 'Atenção', token: '--status-warning', forma: 'atencao' },
  acima_do_suporte: { palavra: 'Acima', frase: 'Acima do suporte', token: '--status-danger', forma: 'acima' },
};

const PROPORCOES = [0.18, 0.08, 0.07, 0.08, 0.09, 0.09, 0.19, 0.22];
const TITULOS = ['Pasto · retiro', 'AEE ha', 'Cab', 'Peso kg', 'Carga', 'Suporte', 'Carga ÷ suporte', 'Recomendação'];

const COLUNAS: ReadonlyArray<Coluna> = TITULOS.map((titulo, indice) => ({
  titulo,
  largura: (PROPORCOES[indice] ?? 0) * LARGURA_UTIL,
  alinhamento: indice > 0 && indice < TITULOS.length - 2 ? 'direita' : 'esquerda',
}));

export function textoDaFaixa(
  faixa: FaixaDaLotacao,
  relacao: number | null,
  origem: FazendaNaLotacao['origemDoPeso'] | null,
) {
  const { palavra } = FAIXAS[faixa];
  return relacao === null ? `${palavra} · sem suporte` : `${palavra} ${comOrigem(formatarPercentual(relacao), origem)}`;
}

function celulaDaFaixa(
  faixa: FaixaDaLotacao | null,
  relacao: number | null,
  origem: PastoNaEntrega['origemDoPeso'],
): Celula {
  if (faixa === null) return { texto: SEM_VALOR, cor: corDoToken('--muted-foreground') };
  const { token, forma } = FAIXAS[faixa];
  const cor = corDoToken(token);
  return {
    texto: textoDaFaixa(faixa, relacao, origem),
    cor,
    fonte: 'negrito',
    icone: { forma, cor, tamanho: TAMANHO_DO_ICONE },
  };
}

const opcional = (valor: number | null, casas = 0) => (valor === null ? SEM_VALOR : formatarNumero(valor, casas));

function situacaoSemCarga(pasto: PastoNaEntrega): Celula {
  const texto = pasto.situacao === 'vedado' ? 'Vedado' : 'Vazio';
  return { texto, cor: corDoToken('--muted-foreground'), fonte: 'negrito' };
}

export function linhaDoPasto(pasto: PastoNaEntrega): LinhaDaTabela {
  const { origemDoPeso: origem } = pasto;
  return {
    tipo: 'comum',
    celulas: [
      { texto: `${pasto.nome} · ${pasto.retiro}` },
      { texto: formatarNumero(pasto.areaEfetivaHa) },
      { texto: opcional(pasto.cabecas) },
      { texto: pasto.pesoMedioKg === null ? SEM_VALOR : comOrigem(formatarNumero(pasto.pesoMedioKg), origem) },
      { texto: pasto.cargaKgPvHa === null ? SEM_VALOR : comOrigem(formatarNumero(pasto.cargaKgPvHa), origem) },
      { texto: opcional(pasto.suporteKgPvHa) },
      pasto.situacao === 'ocupado'
        ? celulaDaFaixa(pasto.faixa, pasto.relacaoCargaSuporte, origem)
        : situacaoSemCarga(pasto),
      { texto: pasto.recomendacao ?? '' },
    ],
  };
}

export function linhaDaFazenda(fazenda: FazendaNaLotacao, pastos: number): LinhaDaTabela {
  const origem = fazenda.origemDoPeso;
  return {
    tipo: 'total',
    celulas: [
      { texto: `Fazenda · ${String(pastos)} pastos` },
      { texto: formatarNumero(fazenda.areaEfetivaHa) },
      { texto: formatarNumero(fazenda.cabecas) },
      { texto: '' },
      { texto: comOrigem(formatarNumero(fazenda.cargaKgPvHa), origem) },
      { texto: formatarNumero(fazenda.suporteKgPvHa) },
      celulaDaFaixa(fazenda.faixa, fazenda.relacaoCargaSuporte, origem),
      { texto: '' },
    ],
  };
}

function indicadoresDaFazenda(lotacao: LotacaoNaEntrega, fazenda: FazendaNaLotacao) {
  const { token, frase } = FAIXAS[fazenda.faixa];
  const relacao = fazenda.relacaoCargaSuporte;
  return [
    {
      rotulo: `Carga ÷ suporte nas ${EPOCAS[lotacao.epoca]}`,
      valor: relacao === null ? SEM_VALOR : comOrigem(formatarPercentual(relacao), fazenda.origemDoPeso),
      nota: frase,
      cor: corDoToken(token),
    },
    { rotulo: 'Carga', valor: comOrigem(formatarNumero(fazenda.cargaKgPvHa), fazenda.origemDoPeso), nota: 'kg PV/ha' },
    { rotulo: 'Suporte', valor: formatarNumero(fazenda.suporteKgPvHa), nota: 'kg PV/ha' },
    {
      rotulo: 'Área efetiva · cabeças',
      valor: `${formatarNumero(fazenda.areaEfetivaHa)} ha`,
      nota: `${formatarNumero(fazenda.cabecas)} cab`,
    },
  ];
}

export function desenharLotacao(folha: Folha, lotacao: LotacaoNaEntrega): void {
  escreverTituloDaPagina(folha, 'Lotação · carga × suporte');
  if (lotacao.fazenda !== null) escreverIndicadores(folha, indicadoresDaFazenda(lotacao, lotacao.fazenda));
  pular(folha, RESPIRO);
  const linhas = lotacao.pastos.map(linhaDoPasto);
  const total = lotacao.fazenda === null ? [] : [linhaDaFazenda(lotacao.fazenda, lotacao.pastos.length)];
  desenharTabela(folha, COLUNAS, [...linhas, ...total]);
  escreverParagrafo(
    folha,
    `Carga e suporte em kg de peso vivo por hectare (kg PV/ha), época das ${EPOCAS[lotacao.epoca]}, referência ${formatarDia(lotacao.diaDeReferencia)}. ≈ = peso estimado, sem pesagem.`,
  );
  if (lotacao.recomendacaoGeral !== null) {
    pular(folha, RESPIRO);
    escreverCaixaDeTexto(folha, { titulo: 'Recomendação do consultor', texto: lotacao.recomendacaoGeral });
  }
}
