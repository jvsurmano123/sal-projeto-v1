import {
  linhaSemProblema,
  PALAVRA_DA_ACAO_NO_RELATORIO,
  PALAVRA_DA_SITUACAO,
  textoDasMedidas,
  TITULOS_DO_RELATORIO,
  type AcaoNoRelatorio,
  type EstadoDaAcaoNoRelatorio,
  type ItemNoRelatorio,
  type RelatorioParaOCliente,
  type SituacaoDoItem,
} from '@central/dominio';
import type { PDFImage } from 'pdf-lib';
import { escreverParagrafo, pular } from './blocosDoPdf.ts';
import { corDoToken, type TokenDaEntrega } from './coresDaEntrega.ts';
import {
  escreverTexto,
  estilo,
  garantirEspaco,
  LARGURA_UTIL,
  MARGEM,
  quebrarEmLinhas,
  type Folha,
} from './folhaDoPdf.ts';
import { formatarDia } from './formatos.ts';
import { alturaDaPrimeiraLinhaDeFotos, desenharFotos, type ImagensDoPdf } from './fotosNoPdf.ts';
import { desenharIcone, type Icone } from './iconesDaEntrega.ts';
import { desenharTabela, type Celula, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

type Marca = { readonly palavra: string; readonly token: TokenDaEntrega; readonly forma: Icone['forma'] };

const TAMANHO_DO_TITULO = 18;
const TAMANHO_DA_PERGUNTA = 11;
const TAMANHO_DA_SITUACAO = 10;
const TAMANHO_DA_CELULA = 9.5;
const ENTRELINHA = 15;
const RESPIRO_DA_SECAO = 26;
const RESPIRO_DO_ITEM = 12;
const LARGURA_DA_SITUACAO = 84;
const LARGURA_DA_PERGUNTA = LARGURA_UTIL - LARGURA_DA_SITUACAO;
const LINHAS_COM_O_TITULO = 4;
const LINHAS_DE_TEXTO_ANTES_DA_FOTO = 4;

const MARCA_DO_ITEM: Readonly<Record<SituacaoDoItem, Marca>> = {
  ok: { palavra: PALAVRA_DA_SITUACAO.ok, token: '--status-ok', forma: 'certo' },
  atencao: { palavra: PALAVRA_DA_SITUACAO.atencao, token: '--status-warning', forma: 'atencao' },
  problema: { palavra: PALAVRA_DA_SITUACAO.problema, token: '--status-danger', forma: 'acima' },
};

const MARCA_DA_ACAO: Readonly<Record<EstadoDaAcaoNoRelatorio, Omit<Marca, 'palavra'>>> = {
  cumprida: { token: '--status-ok', forma: 'certo' },
  feita_a_conferir: { token: '--status-warning', forma: 'atencao' },
  aberta: { token: '--status-warning', forma: 'atencao' },
  vencida: { token: '--status-danger', forma: 'acima' },
};

const COLUNAS_DO_COMBINADO: ReadonlyArray<Coluna> = [
  { titulo: 'O que fazer', largura: LARGURA_UTIL * 0.55, alinhamento: 'esquerda' },
  { titulo: 'Quem', largura: LARGURA_UTIL * 0.28, alinhamento: 'esquerda' },
  { titulo: 'Até', largura: LARGURA_UTIL * 0.17, alinhamento: 'esquerda' },
];

const COLUNAS_DO_QUE_MUDOU: ReadonlyArray<Coluna> = [
  { titulo: 'Ação', largura: LARGURA_UTIL * 0.4, alinhamento: 'esquerda' },
  { titulo: 'Quem', largura: LARGURA_UTIL * 0.22, alinhamento: 'esquerda' },
  { titulo: 'Até', largura: LARGURA_UTIL * 0.15, alinhamento: 'esquerda' },
  { titulo: 'Situação', largura: LARGURA_UTIL * 0.23, alinhamento: 'esquerda' },
];

export function escreverSecao(folha: Folha, titulo: string, alturaDoComeco = 0): void {
  pular(folha, RESPIRO_DA_SECAO);
  garantirEspaco(folha, TAMANHO_DO_TITULO + Math.max(alturaDoComeco, ENTRELINHA * LINHAS_COM_O_TITULO));
  folha.descer(TAMANHO_DO_TITULO);
  escreverTexto(folha, titulo, { x: MARGEM, y: folha.y(), estilo: estilo('titulo', TAMANHO_DO_TITULO) });
  folha.descer(ENTRELINHA / 2);
}

export function escreverTextoCorrido(folha: Folha, texto: string, vazio: string): void {
  const paragrafos = texto.split('\n').filter((paragrafo) => paragrafo.trim() !== '');
  if (paragrafos.length === 0) {
    escreverParagrafo(folha, vazio);
    return;
  }
  for (const paragrafo of paragrafos) escreverParagrafo(folha, paragrafo, estilo('regular', TAMANHO_DA_PERGUNTA));
}

function escreverSituacao(folha: Folha, situacao: SituacaoDoItem | null, y: number): void {
  if (situacao === null) return;
  const { palavra, token, forma } = MARCA_DO_ITEM[situacao];
  const cor = corDoToken(token);
  const x = MARGEM + LARGURA_DA_PERGUNTA;
  const recuo = desenharIcone(folha, { forma, cor, tamanho: TAMANHO_DA_SITUACAO }, { x, y });
  escreverTexto(folha, palavra, { x: x + recuo, y, estilo: estilo('negrito', TAMANHO_DA_SITUACAO, cor) });
}

function escreverPergunta(folha: Folha, { pergunta, situacao }: ItemNoRelatorio): void {
  const negrito = estilo('negrito', TAMANHO_DA_PERGUNTA);
  const largura = LARGURA_DA_PERGUNTA - RESPIRO_DO_ITEM;
  quebrarEmLinhas(folha, pergunta, { estilo: negrito, largura }).forEach((linha, numero) => {
    garantirEspaco(folha, ENTRELINHA);
    folha.descer(ENTRELINHA);
    escreverTexto(folha, linha, { x: MARGEM, y: folha.y(), estilo: negrito });
    if (numero === 0) escreverSituacao(folha, situacao, folha.y());
  });
  folha.descer(ENTRELINHA - TAMANHO_DA_PERGUNTA);
}

function fotosDo(item: ItemNoRelatorio, imagens: ImagensDoPdf): ReadonlyArray<PDFImage> {
  return item.fotos.flatMap(({ id }) => imagens.get(id) ?? []);
}

function alturaDoComecoDoItem(fotos: ReadonlyArray<PDFImage>): number {
  return ENTRELINHA * LINHAS_DE_TEXTO_ANTES_DA_FOTO + alturaDaPrimeiraLinhaDeFotos(fotos);
}

function escreverItem(folha: Folha, item: ItemNoRelatorio, imagens: ImagensDoPdf): void {
  const fotos = fotosDo(item, imagens);
  pular(folha, RESPIRO_DO_ITEM);
  garantirEspaco(folha, alturaDoComecoDoItem(fotos));
  escreverPergunta(folha, item);
  const medida = [textoDasMedidas(item), item.medidas.length === 0 ? '' : (item.alvo ?? '')];
  const medido = medida.filter((parte) => parte !== '').join(' · ');
  for (const texto of [medido, ...item.observacao.split('\n')]) escreverParagrafo(folha, texto);
  desenharFotos(folha, fotos);
}

function escreverSemProblema(folha: Folha, itens: ReadonlyArray<ItemNoRelatorio>): void {
  if (itens.length === 0) return;
  const { semProblema } = TITULOS_DO_RELATORIO;
  pular(folha, RESPIRO_DO_ITEM);
  escreverParagrafo(folha, `${semProblema}: ${linhaSemProblema(itens)}`, estilo('regular', TAMANHO_DA_PERGUNTA));
}

export function escreverOQueVimos(folha: Folha, relatorio: RelatorioParaOCliente, imagens: ImagensDoPdf): void {
  const { vimos, semProblema } = relatorio;
  const [primeiro] = vimos;
  const comeco = primeiro === undefined ? 0 : alturaDoComecoDoItem(fotosDo(primeiro, imagens));
  escreverSecao(folha, TITULOS_DO_RELATORIO.vimos, ENTRELINHA + RESPIRO_DO_ITEM + comeco);
  if (vimos.length + semProblema.length === 0) escreverParagrafo(folha, 'Nenhum item respondido no roteiro.');
  for (const item of vimos) escreverItem(folha, item, imagens);
  escreverSemProblema(folha, semProblema);
}

function celulasDaAcao({ titulo, responsavel, prazo }: AcaoNoRelatorio): ReadonlyArray<Celula> {
  return [{ texto: titulo }, { texto: responsavel }, { texto: formatarDia(prazo) }];
}

function celulaDoEstado(estado: EstadoDaAcaoNoRelatorio): Celula {
  const { token, forma } = MARCA_DA_ACAO[estado];
  const cor = corDoToken(token);
  const icone = { forma, cor, tamanho: TAMANHO_DA_CELULA };
  return { texto: PALAVRA_DA_ACAO_NO_RELATORIO[estado], cor, fonte: 'negrito', icone };
}

export function escreverAcoes(folha: Folha, relatorio: RelatorioParaOCliente): void {
  const { combinamos, desdeAUltima, temVisitaAnterior } = relatorio;
  escreverSecao(folha, TITULOS_DO_RELATORIO.combinamos);
  if (combinamos.length === 0) escreverParagrafo(folha, 'Nenhuma ação combinada nesta visita.');
  else {
    const linhas = combinamos.map((acao): LinhaDaTabela => ({ tipo: 'comum', celulas: celulasDaAcao(acao) }));
    desenharTabela(folha, COLUNAS_DO_COMBINADO, linhas);
  }
  escreverSecao(folha, TITULOS_DO_RELATORIO.desdeAUltima);
  if (desdeAUltima.length === 0) {
    const semAnterior = 'Esta é a primeira visita. Nada combinado antes.';
    escreverParagrafo(folha, temVisitaAnterior ? 'Tudo o que foi combinado está cumprido.' : semAnterior);
    return;
  }
  const mudancas = desdeAUltima.map((acao): LinhaDaTabela => ({
    tipo: 'comum',
    celulas: [...celulasDaAcao(acao), celulaDoEstado(acao.estado)],
  }));
  desenharTabela(folha, COLUNAS_DO_QUE_MUDOU, mudancas);
}
