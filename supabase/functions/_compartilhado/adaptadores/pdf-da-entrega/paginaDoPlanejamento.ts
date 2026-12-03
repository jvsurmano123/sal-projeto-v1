import type { EpocaNoPlanejamento, LoteNoPlanejamento, PlanejamentoNaEntrega } from '@central/aplicacao';
import {
  escreverCaixaDeTexto,
  escreverParagrafo,
  escreverSobretitulo,
  escreverTituloDaPagina,
  pular,
} from './blocosDoPdf.ts';
import { corDoToken } from './coresDaEntrega.ts';
import { APROXIMADO, comOrigem, formatarNumero, formatarToneladasDeQuilos, MENOS, SEM_VALOR } from './formatos.ts';
import { LARGURA_UTIL, type Folha } from './folhaDoPdf.ts';
import { desenharTabela, type Celula, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

const TAMANHO_DO_ICONE = 9.5;
const RESPIRO = 18;

const EPOCAS = {
  aguas: { nome: 'Águas', periodo: 'nov a mar' },
  seca: { nome: 'Seca', periodo: 'abr a out' },
} as const;

function colunas(titulos: ReadonlyArray<string>, proporcoes: ReadonlyArray<number>, direita: number): Coluna[] {
  return titulos.map((titulo, indice) => ({
    titulo,
    largura: (proporcoes[indice] ?? 0) * LARGURA_UTIL,
    alinhamento: indice > 0 && indice <= direita ? 'direita' : 'esquerda',
  }));
}

const COLUNAS_DAS_EPOCAS = colunas(
  ['Época', 'Oferta', 'Demanda', 'Saldo', 'Situação'],
  [0.3, 0.15, 0.15, 0.15, 0.25],
  3,
);
const COLUNAS_DOS_LOTES = colunas(['Lote', 'Curva de ganho', 'Peso de saída'], [0.4, 0.3, 0.3], 0);

export function textoDoSaldo(epoca: EpocaNoPlanejamento): string {
  const toneladas = formatarToneladasDeQuilos(Math.abs(epoca.saldoKgMs));
  const sinal = epoca.saldoKgMs < 0 ? MENOS : '+';
  return comOrigem(`${sinal}${toneladas}`, epoca.origemDoPeso);
}

function situacaoDaEpoca(epoca: EpocaNoPlanejamento): Celula {
  const sobra = epoca.saldoKgMs >= 0;
  const cor = corDoToken(sobra ? '--status-ok' : '--status-danger');
  const forma = sobra ? 'certo' : 'acima';
  return {
    texto: sobra ? 'Sobra capim' : 'Falta capim',
    cor,
    fonte: 'negrito',
    icone: { forma, cor, tamanho: TAMANHO_DO_ICONE },
  };
}

export function linhaDaEpoca(epoca: EpocaNoPlanejamento): LinhaDaTabela {
  const { nome, periodo } = EPOCAS[epoca.epoca];
  return {
    tipo: 'comum',
    celulas: [
      { texto: `${nome} · ${periodo}` },
      { texto: formatarToneladasDeQuilos(epoca.ofertaKgMs) },
      { texto: comOrigem(formatarToneladasDeQuilos(epoca.demandaKgMs), epoca.origemDoPeso) },
      {
        texto: textoDoSaldo(epoca),
        cor: corDoToken(epoca.saldoKgMs < 0 ? '--status-danger' : '--status-ok'),
        fonte: 'negrito',
      },
      situacaoDaEpoca(epoca),
    ],
  };
}

export function textoDaSilagem(epoca: EpocaNoPlanejamento): string | null {
  if (epoca.silagem === null) return null;
  const { toneladas, hectares } = epoca.silagem;
  return `${APROXIMADO} ${formatarNumero(toneladas)} t de silagem · ${APROXIMADO} ${formatarNumero(hectares)} ha`;
}

export function linhaDoLote(lote: LoteNoPlanejamento): LinhaDaTabela {
  const muted = corDoToken('--muted-foreground');
  return {
    tipo: 'comum',
    celulas: [
      { texto: lote.nome },
      lote.curva === null ? { texto: 'sem curva', cor: muted } : { texto: lote.curva },
      lote.curva === null
        ? { texto: 'peso de hoje', cor: muted }
        : { texto: lote.pesoDeSaidaKg === null ? SEM_VALOR : `${formatarNumero(lote.pesoDeSaidaKg)} kg` },
    ],
  };
}

function escreverSilagens(folha: Folha, epocas: ReadonlyArray<EpocaNoPlanejamento>): void {
  for (const epoca of epocas) {
    const texto = textoDaSilagem(epoca);
    if (texto === null) continue;
    pular(folha, RESPIRO);
    const titulo = `Equivalente do déficit da época ${EPOCAS[epoca.epoca].nome.toLowerCase()} (referência)`;
    escreverCaixaDeTexto(folha, { titulo, texto });
  }
}

export function desenharPlanejamento(folha: Folha, planejamento: PlanejamentoNaEntrega): void {
  escreverTituloDaPagina(folha, `Planejamento forrageiro ${String(planejamento.ano)}`);
  escreverParagrafo(
    folha,
    'Quanto capim os pastos oferecem e quanto o rebanho vai comer em cada época, em toneladas de matéria seca (t MS).',
  );
  pular(folha, RESPIRO / 2);
  desenharTabela(folha, COLUNAS_DAS_EPOCAS, planejamento.epocas.map(linhaDaEpoca));
  escreverSilagens(folha, planejamento.epocas);
  if (planejamento.lotes.length > 0) {
    pular(folha, RESPIRO);
    escreverSobretitulo(folha, 'Peso projetado dos lotes');
    desenharTabela(folha, COLUNAS_DOS_LOTES, planejamento.lotes.map(linhaDoLote));
  }
  if (planejamento.recomendacao !== null) {
    pular(folha, RESPIRO);
    escreverCaixaDeTexto(folha, { titulo: 'Recomendação do consultor', texto: planejamento.recomendacao });
  }
}
