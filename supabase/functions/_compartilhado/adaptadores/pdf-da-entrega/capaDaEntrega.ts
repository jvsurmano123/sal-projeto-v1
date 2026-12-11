import type { ConteudoDaEntrega, RelatorioDaEntrega } from '@central/aplicacao';
import { escreverCaixaDeTexto, escreverSobretitulo, pular } from './blocosDoPdf.ts';
import { corDoToken } from './coresDaEntrega.ts';
import {
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  LARGURA_DA_PAGINA,
  LARGURA_UTIL,
  MARGEM,
  quebrarEmLinhas,
  TOPO,
  traco,
  type Folha,
} from './folhaDoPdf.ts';
import { formatarDia, formatarNumero } from './formatos.ts';
import { ALTURA_DO_LOGO, FORMAS_DO_LOGO, LARGURA_DO_LOGO } from './logoDaMaxima.ts';
import { tituloDoFechamento } from './paginaDoFechamento.ts';

export type IdentidadeDoDocumento = { readonly titulo: string; readonly subtitulo: string; readonly secao: string };

const LARGURA_DO_LOGO_NA_CAPA = 110;
const TAMANHO_DO_TITULO = 32;
const TAMANHO_DO_SUBTITULO = 18;
const TAMANHO_DO_CORPO = 11;
const ENTRELINHA = 16;
const ALTURA_DO_SUMARIO = 210;
const RESPIRO = 28;

const EPOCAS = { aguas: 'Águas', seca: 'Seca' } as const;

export function identidadeDoDocumento(conteudo: ConteudoDaEntrega): IdentidadeDoDocumento {
  switch (conteudo.tipo) {
    case 'carga_suporte':
      return {
        titulo: 'Lotação · carga × suporte',
        subtitulo: `${EPOCAS[conteudo.epoca]} · referência ${formatarDia(conteudo.diaDeReferencia)}`,
        secao: 'Lotação · carga × suporte por pasto',
      };
    case 'planejamento_alimentar':
      return {
        titulo: 'Planejamento forrageiro',
        subtitulo: `Ano ${String(conteudo.ano)}`,
        secao: 'Planejamento forrageiro · águas e seca',
      };
    case 'pan':
      return {
        titulo: `PAN ${String(conteudo.ano)} · suplementação`,
        subtitulo: `Ano ${String(conteudo.ano)}`,
        secao: `PAN ${String(conteudo.ano)} · suplementação por categoria`,
      };
    case 'fechamento_consumo':
      return {
        titulo: tituloDoFechamento(conteudo),
        subtitulo: 'Consumo real × alvo',
        secao: tituloDoFechamento(conteudo),
      };
  }
}

export function desenharLogo(folha: Folha): void {
  const escala = LARGURA_DO_LOGO_NA_CAPA / LARGURA_DO_LOGO;
  for (const forma of FORMAS_DO_LOGO) {
    folha.pagina().drawSvgPath(forma.caminho, { x: MARGEM, y: TOPO, scale: escala, color: corDoToken(forma.token) });
  }
  folha.irPara(TOPO - ALTURA_DO_LOGO * escala);
}

function escreverLinhas(
  folha: Folha,
  linhas: ReadonlyArray<string>,
  estiloDoTexto = estilo('regular', TAMANHO_DO_CORPO),
) {
  for (const linha of linhas) {
    folha.descer(ENTRELINHA);
    escreverTexto(folha, linha, { x: MARGEM, y: folha.y(), estilo: estiloDoTexto });
  }
}

function escreverTitulos(folha: Folha, relatorio: RelatorioDaEntrega, identidade: IdentidadeDoDocumento): void {
  pular(folha, RESPIRO * 3);
  escreverSobretitulo(folha, `Entrega de consultoria · versão ${String(relatorio.versao.numero)}`);
  const titulo = estilo('titulo', TAMANHO_DO_TITULO);
  for (const linha of quebrarEmLinhas(folha, identidade.titulo, { estilo: titulo, largura: LARGURA_UTIL })) {
    folha.descer(TAMANHO_DO_TITULO * (ENTRELINHA / TAMANHO_DO_CORPO) * 0.8);
    escreverTexto(folha, linha, { x: MARGEM, y: folha.y(), estilo: titulo });
  }
  folha.descer(TAMANHO_DO_SUBTITULO * 2);
  escreverTexto(folha, identidade.subtitulo, {
    x: MARGEM,
    y: folha.y(),
    estilo: estilo('titulo', TAMANHO_DO_SUBTITULO),
  });
  folha.descer(TAMANHO_DO_SUBTITULO);
  traco(folha, { y: folha.y(), espessura: 3, cor: corDoToken('--accent'), largura: RESPIRO * 2 });
}

function linhaDoLocal(relatorio: RelatorioDaEntrega): string {
  const { fazenda, conteudo } = relatorio.versao;
  const local = [fazenda.municipio, fazenda.uf === null ? null : `(${fazenda.uf})`].filter((parte) => parte !== null);
  const area =
    conteudo.tipo === 'carga_suporte' && conteudo.fazenda !== null
      ? [
          `${formatarNumero(conteudo.fazenda.areaEfetivaHa)} ha de área efetiva`,
          `${formatarNumero(conteudo.fazenda.cabecas)} cabeças`,
        ]
      : [];
  return [local.join(' '), ...area].filter((parte) => parte !== '').join(' · ');
}

function escreverCliente(folha: Folha, relatorio: RelatorioDaEntrega): void {
  const { fazenda, publicacao } = relatorio.versao;
  pular(folha, RESPIRO / 2);
  escreverLinhas(folha, [`${fazenda.cliente} · ${fazenda.nome}`], estilo('negrito', TAMANHO_DO_CORPO));
  const muted = estilo('regular', TAMANHO_DO_CORPO, corDoToken('--muted-foreground'));
  const local = linhaDoLocal(relatorio);
  escreverLinhas(
    folha,
    [...(local === '' ? [] : [local]), `Consultoria: ${publicacao.publicadaPor} · Máxima Agronegócios`],
    muted,
  );
  if (relatorio.comentario !== null) {
    pular(folha, RESPIRO);
    escreverCaixaDeTexto(folha, { titulo: 'Comentário da entrega', texto: relatorio.comentario });
  }
}

function escreverSumario(folha: Folha, identidade: IdentidadeDoDocumento): void {
  folha.irPara(Math.min(folha.y() - RESPIRO, ALTURA_DO_SUMARIO));
  escreverSobretitulo(folha, 'Nesta entrega');
  traco(folha, { y: folha.y(), espessura: 0.5, cor: corDoToken('--border') });
  folha.descer(ENTRELINHA * 1.5);
  escreverTexto(folha, `1  ${identidade.secao}`, {
    x: MARGEM,
    y: folha.y(),
    estilo: estilo('regular', TAMANHO_DO_CORPO),
  });
  const muted = estilo('regular', TAMANHO_DO_CORPO, corDoToken('--muted-foreground'));
  escreverAlinhadoADireita(folha, 'p. 2', { x: LARGURA_DA_PAGINA - MARGEM, y: folha.y(), estilo: muted });
  folha.descer(ENTRELINHA / 2);
  traco(folha, { y: folha.y(), espessura: 0.5, cor: corDoToken('--border') });
}

export function desenharCapa(folha: Folha, relatorio: RelatorioDaEntrega): void {
  const identidade = identidadeDoDocumento(relatorio.versao.conteudo);
  desenharLogo(folha);
  escreverTitulos(folha, relatorio, identidade);
  escreverCliente(folha, relatorio);
  escreverSumario(folha, identidade);
}
