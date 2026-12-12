import type { ChamadoDoSuporte, FiltroDosChamados } from '../tipos.ts';

export const OPCOES_DO_FILTRO: ReadonlyArray<{ readonly valor: FiltroDosChamados; readonly rotulo: string }> = [
  { valor: 'abertos', rotulo: 'Abertos' },
  { valor: 'respondidos', rotulo: 'Respondidos' },
  { valor: 'todos', rotulo: 'Todos' },
];

const VAZIO: Readonly<Record<FiltroDosChamados, string>> = {
  abertos: 'Nenhum chamado aberto',
  respondidos: 'Nenhum chamado respondido',
  todos: 'Nenhum chamado ainda',
};

function passaNoFiltro(chamado: ChamadoDoSuporte, filtro: FiltroDosChamados): boolean {
  if (filtro === 'abertos') return chamado.situacao === 'aberto';
  if (filtro === 'respondidos') return chamado.situacao === 'respondido';
  return true;
}

function ordem(a: ChamadoDoSuporte, b: ChamadoDoSuporte): number {
  if (a.situacao !== b.situacao) return a.situacao === 'aberto' ? -1 : 1;
  if (a.situacao === 'aberto') return Date.parse(a.criadoEm) - Date.parse(b.criadoEm);
  return Date.parse(b.resposta?.respondidoEm ?? b.criadoEm) - Date.parse(a.resposta?.respondidoEm ?? a.criadoEm);
}

export function filaDoSuporte(
  chamados: ReadonlyArray<ChamadoDoSuporte>,
  filtro: FiltroDosChamados,
): ReadonlyArray<ChamadoDoSuporte> {
  return chamados.filter((chamado) => passaNoFiltro(chamado, filtro)).toSorted(ordem);
}

export function textoDoVazio(filtro: FiltroDosChamados): string {
  return VAZIO[filtro];
}

export function textoDoContador(chamados: ReadonlyArray<ChamadoDoSuporte>): string {
  const abertos = chamados.filter(({ situacao }) => situacao === 'aberto').length;
  const total = `${String(chamados.length)} ${chamados.length === 1 ? 'chamado' : 'chamados'}`;
  return `${total} · ${String(abertos)} ${abertos === 1 ? 'aberto' : 'abertos'}`;
}

export function trecho(texto: string, limite = 120): string {
  const linha = texto.replace(/\s+/gu, ' ').trim();
  return linha.length <= limite ? linha : `${linha.slice(0, limite - 1).trimEnd()}…`;
}
