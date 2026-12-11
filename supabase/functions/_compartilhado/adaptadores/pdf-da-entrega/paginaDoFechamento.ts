import type { CategoriaNoFechamento, FechamentoNaEntrega } from '@central/aplicacao';
import { escreverCaixaDeTexto, escreverParagrafo, escreverTituloDaPagina, pular } from './blocosDoPdf.ts';
import { corDoToken, type TokenDaEntrega } from './coresDaEntrega.ts';
import { APROXIMADO, formatarComSinal, formatarNumero, formatarReais, SEM_VALOR } from './formatos.ts';
import { estilo, LARGURA_UTIL, type Folha } from './folhaDoPdf.ts';
import type { Icone } from './iconesDaEntrega.ts';
import { desenharTabela, type Celula, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

const TAMANHO_DO_ICONE = 9.5;
const TAMANHO_DA_NOTA = 9;
const RESPIRO = 18;
const CEM_POR_CENTO = 100;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const SITUACOES: Readonly<
  Record<CategoriaNoFechamento['situacao'], { palavra: string; token: TokenDaEntrega; forma: Icone['forma'] }>
> = {
  ok: { palavra: 'Na meta', token: '--status-ok', forma: 'certo' },
  warning: { palavra: 'Atenção', token: '--status-warning', forma: 'atencao' },
  danger: { palavra: 'Crítico', token: '--status-danger', forma: 'acima' },
};

const TITULOS = ['Categoria', 'Suplemento', 'Cab', 'Alvo g', 'Real g', 'Var.', 'Toler.', 'R$ cab/dia', 'Situação'];
const PROPORCOES = [0.16, 0.16, 0.055, 0.075, 0.075, 0.08, 0.09, 0.175, 0.13];

const COLUNAS: ReadonlyArray<Coluna> = TITULOS.map((titulo, indice) => ({
  titulo,
  largura: (PROPORCOES[indice] ?? 0) * LARGURA_UTIL,
  alinhamento: indice >= 2 && indice <= 7 ? 'direita' : 'esquerda',
}));

const NOTA =
  'Real é o consumo do mês rateado por cabeça e dia; alvo é o do PAN. Var. é o desvio do real sobre o alvo, comparado com a tolerância. ≈ = custo estimado pela tabela do suplemento; sem base = suplemento sem preço pago nem de tabela.';

export function tituloDoFechamento(fechamento: Pick<FechamentoNaEntrega, 'ano' | 'mes'>): string {
  const mes = MESES[fechamento.mes - 1] ?? String(fechamento.mes);
  return `Fechamento de consumo · ${mes}/${String(fechamento.ano)}`;
}

function custoDoTotal(origem: FechamentoNaEntrega['origemDoCustoDoTotal']): string | null {
  switch (origem) {
    case 'real':
      return null;
    case 'estimado':
      return 'custo estimado';
    case 'sem_base':
      return 'sem base de custo';
  }
}

function linhaDeResumo(fechamento: FechamentoNaEntrega): string {
  const partes = [
    `${formatarNumero(fechamento.distribuidoKg)} kg distribuídos no mês`,
    `situação do total: ${SITUACOES[fechamento.situacaoDoTotal].palavra}`,
    custoDoTotal(fechamento.origemDoCustoDoTotal),
    fechamento.completo === 'nao' ? `${APROXIMADO} incompleto` : null,
  ];
  return partes.filter((parte) => parte !== null).join(' · ');
}

function variacaoEmPercentual(categoria: CategoriaNoFechamento): number {
  return categoria.alvoGramas === 0 ? 0 : (categoria.realGramas / categoria.alvoGramas - 1) * CEM_POR_CENTO;
}

function celulaDoAlvo(categoria: CategoriaNoFechamento): Celula {
  return categoria.alvoGramas === 0
    ? { texto: SEM_VALOR, cor: corDoToken('--muted-foreground') }
    : { texto: formatarNumero(categoria.alvoGramas) };
}

function celulaDaVariacao(categoria: CategoriaNoFechamento): Celula {
  if (categoria.alvoGramas === 0) return { texto: SEM_VALOR, cor: corDoToken('--muted-foreground') };
  const variacao = variacaoEmPercentual(categoria);
  const fora = Math.abs(variacao) > categoria.toleranciaPct;
  return {
    texto: `${formatarComSinal(variacao)}%`,
    cor: corDoToken(fora ? '--status-danger' : '--foreground'),
    fonte: 'negrito',
  };
}

function celulaDoCusto(categoria: CategoriaNoFechamento): Celula {
  if (categoria.origemDoCusto === 'sem_base') {
    return { texto: 'sem base', cor: corDoToken('--muted-foreground') };
  }
  const reais = formatarReais(categoria.custoRealCabDia);
  return categoria.origemDoCusto === 'estimado' ? { texto: `${APROXIMADO} ${reais}` } : { texto: reais };
}

function celulaDaSituacao(categoria: CategoriaNoFechamento): Celula {
  const { palavra, token, forma } = SITUACOES[categoria.situacao];
  const cor = corDoToken(token);
  return { texto: palavra, cor, fonte: 'negrito', icone: { forma, cor, tamanho: TAMANHO_DO_ICONE } };
}

function linhaDaCategoria(categoria: CategoriaNoFechamento): LinhaDaTabela {
  return {
    tipo: 'comum',
    celulas: [
      { texto: categoria.nome, fonte: 'negrito' },
      { texto: categoria.suplemento },
      { texto: formatarNumero(categoria.cabecas) },
      celulaDoAlvo(categoria),
      { texto: formatarNumero(categoria.realGramas) },
      celulaDaVariacao(categoria),
      { texto: `±${formatarNumero(categoria.toleranciaPct)}%` },
      celulaDoCusto(categoria),
      celulaDaSituacao(categoria),
    ],
  };
}

export function desenharFechamento(folha: Folha, fechamento: FechamentoNaEntrega): void {
  escreverTituloDaPagina(folha, tituloDoFechamento(fechamento));
  const cor = corDoToken(SITUACOES[fechamento.situacaoDoTotal].token);
  escreverParagrafo(folha, linhaDeResumo(fechamento), estilo('negrito', TAMANHO_DA_NOTA + 1, cor));
  pular(folha, RESPIRO / 2);
  desenharTabela(folha, COLUNAS, fechamento.categorias.map(linhaDaCategoria));
  escreverParagrafo(folha, NOTA, estilo('regular', TAMANHO_DA_NOTA, corDoToken('--muted-foreground')));
  if (fechamento.comentario !== null) {
    pular(folha, RESPIRO);
    escreverCaixaDeTexto(folha, { titulo: 'Comentário do fechamento', texto: fechamento.comentario });
  }
}
