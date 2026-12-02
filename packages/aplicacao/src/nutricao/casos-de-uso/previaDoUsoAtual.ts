import {
  autorizar,
  sucesso,
  usoAtualDaCategoria,
  type CategoriaAnimal,
  type RecusaNaFazenda,
  type Resultado,
  type UsoAtualDaCategoria,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { LeitorDeNutricao, LeitorDoRebanhoAtual, LoteDoRebanhoAtual } from '../portas.ts';
import { suplementosEmUso } from '../usoAtual.ts';

export type PedidoDaPreviaDoUsoAtual = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
};

export type SuplementoNosLotes = { readonly suplemento: string; readonly cabecas: number };

export type LinhaDaPreviaDoUsoAtual = {
  readonly categoria: CategoriaAnimal;
  readonly cabecas: number;
  readonly lotes: number;
  readonly emUso: ReadonlyArray<SuplementoNosLotes>;
  readonly noPan: UsoAtualDaCategoria;
};

export type ErroDaPreviaDoUsoAtual = RecusaNaFazenda | FalhaDeConexao;

export type DependenciasDaPreviaDoUsoAtual = {
  readonly rebanho: LeitorDoRebanhoAtual;
  readonly nutricao: LeitorDeNutricao;
};

function suplementosNosLotes(lotes: ReadonlyArray<LoteDoRebanhoAtual>): ReadonlyArray<SuplementoNosLotes> {
  const porSuplemento = new Map<string, number>();
  lotes.forEach(({ suplementoId, cabecas }) => {
    if (suplementoId !== null) porSuplemento.set(suplementoId, (porSuplemento.get(suplementoId) ?? 0) + cabecas);
  });
  return [...porSuplemento]
    .map(([suplemento, cabecas]) => ({ suplemento, cabecas }))
    .toSorted((um, outro) => outro.cabecas - um.cabecas);
}

export function criarPreviaDoUsoAtual(dependencias: DependenciasDaPreviaDoUsoAtual) {
  return async function previaDoUsoAtual({
    usuario,
    fazendaId,
  }: PedidoDaPreviaDoUsoAtual): Promise<Resultado<ReadonlyArray<LinhaDaPreviaDoUsoAtual>, ErroDaPreviaDoUsoAtual>> {
    const autorizado = autorizar(usuario, { tipo: 'editar_pan' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const [rebanho, lotes, suplementos] = await Promise.all([
      dependencias.rebanho.lerCabecasPorCategoria(fazendaId),
      dependencias.rebanho.lerLotesAtivos(fazendaId),
      dependencias.nutricao.lerSuplementos(fazendaId),
    ]);
    if (!rebanho.ok) return rebanho;
    if (!lotes.ok) return lotes;
    if (!suplementos.ok) return suplementos;
    const usos = suplementosEmUso(lotes.valor, suplementos.valor);
    return sucesso(
      rebanho.valor.map(({ categoria, cabecas }) => {
        const daCategoria = lotes.valor.filter((lote) => lote.categoria === categoria);
        return {
          categoria,
          cabecas,
          lotes: daCategoria.length,
          emUso: suplementosNosLotes(daCategoria),
          noPan: usoAtualDaCategoria(usos, categoria),
        };
      }),
    );
  };
}
