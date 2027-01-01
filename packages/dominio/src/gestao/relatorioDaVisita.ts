import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type TextosDoRelatorio = {
  readonly lido: string;
  readonly atual: string;
  readonly editado: string;
};

export type RelatorioMudou = { readonly codigo: 'relatorio_mudou' };

function linhasQueChegaram(antes: string, depois: string): string | null {
  if (antes === '') return depois;
  return depois.startsWith(`${antes}\n`) ? depois.slice(antes.length + 1) : null;
}

function temAsLinhas(texto: string, linhas: string): boolean {
  return `\n${texto}\n`.includes(`\n${linhas}\n`);
}

function edicaoJaGravada({ lido, atual, editado }: TextosDoRelatorio): boolean {
  if (editado === '' || linhasQueChegaram(editado, atual) === null) return false;
  return linhasQueChegaram(lido, editado) !== null || linhasQueChegaram(lido, atual) === null;
}

export function relatorioJunto(textos: TextosDoRelatorio): Resultado<string, RelatorioMudou> {
  const { lido, atual, editado } = textos;
  if (atual === lido || atual === editado) return sucesso(editado);
  if (edicaoJaGravada(textos)) return sucesso(atual);
  const chegou = linhasQueChegaram(lido, atual);
  if (chegou === null) return falha({ codigo: 'relatorio_mudou' });
  if (temAsLinhas(editado, chegou) && !temAsLinhas(lido, chegou)) return sucesso(editado);
  return sucesso(editado === '' ? chegou : `${editado}\n${chegou}`);
}
