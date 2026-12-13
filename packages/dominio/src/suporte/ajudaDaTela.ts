import type { ProcedimentoOperacional } from '../padroes/padroesDocumentais.ts';

function partes(caminho: string): ReadonlyArray<string> {
  return caminho.split('/').filter((parte) => parte !== '');
}

export function rotaCasaComATela(rota: string, tela: string): boolean {
  const daRota = partes(rota.split(/[?#]/u)[0] ?? '');
  const daTela = partes(tela.trim());
  if (daTela.length === 0 || daRota.length !== daTela.length) return false;
  return daTela.every((parte, posicao) => {
    const atual = daRota[posicao] ?? '';
    return parte.startsWith(':') ? atual !== '' : parte === atual;
  });
}

export function popsDaTela(
  pops: ReadonlyArray<ProcedimentoOperacional>,
  rota: string,
): ReadonlyArray<ProcedimentoOperacional> {
  return pops.filter((pop) => (pop.telas ?? []).some((tela) => rotaCasaComATela(rota, tela)));
}

export type PublicoDaAjuda = 'fazenda' | 'consultor';

const SO_DA_MAXIMA = new Set(['consultor', 'gestor', 'diretoria', 'diretoria técnica', 'suporte']);

function ehSoDaMaxima(pop: ProcedimentoOperacional): boolean {
  return pop.quemVe.length > 0 && pop.quemVe.every((quem) => SO_DA_MAXIMA.has(quem.trim().toLocaleLowerCase('pt-BR')));
}

export function popsDoPublico(
  pops: ReadonlyArray<ProcedimentoOperacional>,
  publico: PublicoDaAjuda,
): ReadonlyArray<ProcedimentoOperacional> {
  return publico === 'consultor' ? pops : pops.filter((pop) => !ehSoDaMaxima(pop));
}
