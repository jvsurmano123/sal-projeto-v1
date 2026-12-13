import type { ProcedimentoOperacional } from '@central/dominio';

export type TemaDaAjuda = {
  readonly id: string;
  readonly titulo: string;
  readonly pops: ReadonlyArray<ProcedimentoOperacional>;
};

const TEMA_SEM_MODULO = 'Geral';

function tituloDoTema(pop: ProcedimentoOperacional): string {
  const modulo = pop.moduloDoCampo.trim();
  return modulo === '' ? TEMA_SEM_MODULO : modulo;
}

export function temasDosPops(pops: ReadonlyArray<ProcedimentoOperacional>): ReadonlyArray<TemaDaAjuda> {
  const titulos = [...new Set(pops.map(tituloDoTema))];
  return titulos.map((titulo) => ({
    id: titulo.toLocaleLowerCase('pt-BR'),
    titulo,
    pops: pops.filter((pop) => tituloDoTema(pop) === titulo),
  }));
}

function textoDoPop(pop: ProcedimentoOperacional): string {
  return [pop.titulo, pop.codigo, pop.moduloDoCampo, ...pop.blocos.map((bloco) => bloco.texto)]
    .join(' ')
    .toLocaleLowerCase('pt-BR');
}

export function popsQueBatem(
  pops: ReadonlyArray<ProcedimentoOperacional>,
  termo: string,
): ReadonlyArray<ProcedimentoOperacional> {
  const busca = termo.trim().toLocaleLowerCase('pt-BR');
  return busca === '' ? pops : pops.filter((pop) => textoDoPop(pop).includes(busca));
}

export function referenciaDoPop(pop: ProcedimentoOperacional, versao: number | null): string {
  return versao === null ? pop.codigo : `${pop.codigo} · versão ${String(versao)}`;
}

export function contagemDoTema(tema: TemaDaAjuda): string {
  return tema.pops.length === 1 ? '1 passo a passo' : `${String(tema.pops.length)} passo a passo`;
}
