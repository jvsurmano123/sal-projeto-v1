import { PDFDocument } from 'pdf-lib';
import type { ConteudoDoPbcEmPdf, NotaDoPbcLida } from '../../pbc.ts';
import {
  escreverCabecalhoDoConteudo,
  escreverParagrafo,
  escreverSobretitulo,
  escreverTituloDaPagina,
  pular,
} from './blocosDoPdf.ts';
import { abrirFolha, type Folha } from './folhaDoPdf.ts';
import { formatarDia } from './formatos.ts';
import { desenharTabela, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

const TITULO = 'Painel de bordo do cliente';

const SIMBOLOS_SEM_GLIFO = /[▲▼✓✕⚠]\s?/gu;

const COLUNAS_DO_BLOCO: ReadonlyArray<Coluna> = [
  { titulo: 'Indicador', largura: 150, alinhamento: 'esquerda' },
  { titulo: 'Valor', largura: 90, alinhamento: 'direita' },
  { titulo: 'Unidade', largura: 60, alinhamento: 'esquerda' },
  { titulo: 'Detalhe', largura: 199, alinhamento: 'esquerda' },
];

const COLUNAS_DO_ANTES_E_DEPOIS: ReadonlyArray<Coluna> = [
  { titulo: 'Indicador', largura: 160, alinhamento: 'esquerda' },
  { titulo: 'Antes', largura: 90, alinhamento: 'direita' },
  { titulo: 'Agora', largura: 90, alinhamento: 'direita' },
  { titulo: 'Unidade', largura: 70, alinhamento: 'esquerda' },
  { titulo: 'Variação', largura: 89, alinhamento: 'direita' },
];

function limpo(texto: string): string {
  return texto.replace(SIMBOLOS_SEM_GLIFO, '').trim();
}

function linha(textos: ReadonlyArray<string>): LinhaDaTabela {
  return { celulas: textos.map((texto) => ({ texto: limpo(texto) })), tipo: 'comum' };
}

function escreverIndice(folha: Folha, indice: ConteudoDoPbcEmPdf['indiceDeExecucao']): void {
  if (indice === null) return;
  escreverSobretitulo(folha, 'Índice de execução · só Máxima (D-876)');
  escreverParagrafo(folha, limpo(`${String(indice.valor)} / 100 · ${indice.palavra} · ${indice.composicao}`));
  pular(folha, 4);
}

function escreverAntesEDepois(folha: Folha, comparacao: ConteudoDoPbcEmPdf['antesEDepois']): void {
  escreverSobretitulo(folha, `Antes × depois · linha de base ${limpo(comparacao.linhaDeBase)}`);
  if (comparacao.itens.length === 0) {
    escreverParagrafo(folha, 'Sem base para comparar: nenhum indicador tem número na linha de base.');
    pular(folha, 4);
    return;
  }
  desenharTabela(
    folha,
    COLUNAS_DO_ANTES_E_DEPOIS,
    comparacao.itens.map((item) => linha([item.rotulo, item.antes, item.agora, item.unidade, item.variacao])),
  );
  pular(folha, 4);
}

function escreverBlocos(folha: Folha, blocos: ConteudoDoPbcEmPdf['blocos']): void {
  for (const bloco of blocos) {
    escreverSobretitulo(folha, limpo(bloco.titulo));
    if (bloco.numeros.length === 0) {
      escreverParagrafo(folha, 'Sem indicadores para mostrar neste bloco.');
      continue;
    }
    desenharTabela(
      folha,
      COLUNAS_DO_BLOCO,
      bloco.numeros.map((numero) => linha([numero.rotulo, numero.valor, numero.unidade ?? '', numero.detalhe ?? ''])),
    );
    pular(folha, 4);
  }
}

function textoDaNota(nota: NotaDoPbcLida): string {
  const marca = nota.visibilidade === 'privada' ? ' · privada, só Máxima' : '';
  return limpo(`${nota.texto} (${nota.autor} · ${formatarDia(nota.criadaEm.slice(0, 10))}${marca})`);
}

function escreverNotas(folha: Folha, notas: ReadonlyArray<NotaDoPbcLida>): void {
  escreverSobretitulo(folha, 'Comentários da consultora');
  if (notas.length === 0) {
    escreverParagrafo(folha, 'Nenhum comentário no período.');
    return;
  }
  for (const nota of notas) escreverParagrafo(folha, textoDaNota(nota));
}

function escreverVisoesInternas(folha: Folha, linhas: ConteudoDoPbcEmPdf['visoesInternas']): void {
  if (linhas.length === 0) return;
  pular(folha, 4);
  escreverSobretitulo(folha, 'Visões internas · o cliente não vê');
  for (const visao of linhas) escreverParagrafo(folha, limpo(`${visao.rotulo}: ${visao.valor}`));
}

export async function gerarPdfDoPbc(conteudo: ConteudoDoPbcEmPdf): Promise<Uint8Array> {
  const documento = await PDFDocument.create({ updateMetadata: false });
  documento.setTitle(`${conteudo.fazenda} · ${TITULO}`);
  documento.setCreator('Central Máxima');
  documento.setProducer('Central Máxima');
  documento.setCreationDate(conteudo.geradoEm);
  const folha = await abrirFolha(documento);
  folha.aoAbrirPagina((aberta) => {
    escreverCabecalhoDoConteudo(aberta, {
      esquerda: `${conteudo.fazenda} · ${TITULO}`,
      direita: limpo(conteudo.periodo),
    });
  });
  escreverTituloDaPagina(folha, TITULO);
  escreverSobretitulo(folha, `${conteudo.fazenda} · ${conteudo.cliente} · ${limpo(conteudo.periodo)}`);
  escreverParagrafo(folha, `Consultora: ${conteudo.consultora}`);
  pular(folha, 4);
  escreverIndice(folha, conteudo.indiceDeExecucao);
  escreverAntesEDepois(folha, conteudo.antesEDepois);
  escreverBlocos(folha, conteudo.blocos);
  escreverNotas(folha, conteudo.notas);
  escreverVisoesInternas(folha, conteudo.visoesInternas);
  pular(folha, 8);
  escreverParagrafo(
    folha,
    `Gerado pela Central em ${formatarDia(conteudo.geradoEm.toISOString().slice(0, 10))}. Números sem base aparecem como "sem base".`,
  );
  return documento.save({ useObjectStreams: false });
}
