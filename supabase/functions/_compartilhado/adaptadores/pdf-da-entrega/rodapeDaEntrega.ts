import type { RelatorioDaEntrega } from '@central/aplicacao';
import { corDoToken } from './coresDaEntrega.ts';
import { formatarDataDoInstante, formatarDataEHora } from './formatos.ts';
import {
  escreverAlinhadoADireita,
  escreverTexto,
  estilo,
  LARGURA_DA_PAGINA,
  MARGEM,
  traco,
  type Folha,
} from './folhaDoPdf.ts';

const TAMANHO = 9;
const ALTURA_DO_TRACO = 72;
const PRIMEIRA_LINHA = 58;
const SEGUNDA_LINHA = 46;

export function textosDoRodape({ versao, geradoEm }: RelatorioDaEntrega) {
  const { publicacao, fazenda } = versao;
  const publicadaEm = formatarDataDoInstante(publicacao.publicadaEm, fazenda.fuso);
  return {
    versao: `Versão ${String(versao.numero)} · publicada em ${publicadaEm} por ${publicacao.publicadaPor}`,
    geracao: `Gerado em ${formatarDataEHora(geradoEm, fazenda.fuso)} · Central Máxima · documento confidencial do cliente`,
  };
}

export function textoDaPagina(numero: number, total: number): string {
  return `Página ${String(numero)} de ${String(total)}`;
}

export function escreverRodapes(folha: Folha, relatorio: RelatorioDaEntrega): void {
  const { versao, geracao } = textosDoRodape(relatorio);
  const paginas = folha.documento.getPages();
  const negrito = estilo('negrito', TAMANHO);
  const regular = estilo('regular', TAMANHO, corDoToken('--muted-foreground'));
  paginas.forEach((pagina, indice) => {
    folha.usarPagina(pagina);
    traco(folha, { y: ALTURA_DO_TRACO, espessura: 1, cor: corDoToken('--foreground') });
    escreverTexto(folha, versao, { x: MARGEM, y: PRIMEIRA_LINHA, estilo: negrito });
    escreverTexto(folha, geracao, { x: MARGEM, y: SEGUNDA_LINHA, estilo: regular });
    const numero = textoDaPagina(indice + 1, paginas.length);
    escreverAlinhadoADireita(folha, numero, { x: LARGURA_DA_PAGINA - MARGEM, y: SEGUNDA_LINHA, estilo: negrito });
  });
}
