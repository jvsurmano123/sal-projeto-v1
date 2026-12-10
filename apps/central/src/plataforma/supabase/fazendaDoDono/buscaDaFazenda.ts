import { falha, type Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { ResultadoDeBusca } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { linhasDa, lerLinhasDasEntregas } from './consultasDaFazenda.ts';
import { entregasDaFazenda, nomeDoDocumento } from './entregasDaFazenda.ts';

export type LinhaDoLoteDaBusca = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly pasto: { readonly nome: string } | null;
};

export type LinhaDoPastoDaBusca = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: { readonly nome: string } | null;
  readonly area_oficial_ha: number | null;
};

export type LinhaDoDocumentoDaBusca = {
  readonly id: string;
  readonly tipo: string;
  readonly ano: number | null;
};

export type LinhasDaBusca = {
  readonly lotes: ReadonlyArray<LinhaDoLoteDaBusca>;
  readonly pastos: ReadonlyArray<LinhaDoPastoDaBusca>;
  readonly documentos: ReadonlyArray<LinhaDoDocumentoDaBusca>;
  readonly entregas: ReadonlyArray<{ readonly id: string; readonly titulo: string; readonly detalhe: string }>;
};

function ha(valor: number | null): string {
  return valor === null ? 'sem área' : `${valor.toLocaleString('pt-BR')} ha`;
}

export function buscaDaFazenda(linhas: LinhasDaBusca): ReadonlyArray<ResultadoDeBusca> {
  const lotes: ReadonlyArray<ResultadoDeBusca> = linhas.lotes.map((lote) => ({
    id: `lote:${lote.id}`,
    tipo: 'lote',
    titulo: `Lote ${lote.nome}`,
    contexto: `${lote.codigo} · ${lote.pasto?.nome ?? 'sem pasto'}`,
  }));
  const pastos: ReadonlyArray<ResultadoDeBusca> = linhas.pastos.map((pasto) => ({
    id: `pasto:${pasto.id}`,
    tipo: 'pasto',
    titulo: pasto.nome,
    contexto: `${pasto.retiro?.nome ?? 'Sem retiro'} · ${ha(pasto.area_oficial_ha)}`,
  }));
  const entregas: ReadonlyArray<ResultadoDeBusca> = linhas.entregas.map((entrega) => ({
    id: `entrega:${entrega.id}`,
    tipo: 'entrega',
    titulo: entrega.titulo,
    contexto: entrega.detalhe,
  }));
  const documentos: ReadonlyArray<ResultadoDeBusca> = linhas.documentos.map((documento) => ({
    id: `documento:${documento.id}`,
    tipo: 'documento',
    titulo: nomeDoDocumento(documento),
    contexto: 'Documento publicado',
  }));
  return [...lotes, ...pastos, ...entregas, ...documentos];
}

export function criarLeitorDaBuscaDaFazenda(cliente: ClienteSupabase) {
  return async (fazendaId: string): Promise<Resultado<ReadonlyArray<ResultadoDeBusca>, ErroDeExemplo>> => {
    const [lotes, pastos, documentos, entregas] = await Promise.all([
      cliente
        .from('lote')
        .select('id, codigo, nome, local_tipo, local_id')
        .eq('fazenda_id', fazendaId)
        .eq('situacao', 'ativo')
        .order('nome'),
      cliente
        .from('pasto')
        .select('id, nome, retiro (nome), area_oficial_ha')
        .eq('fazenda_id', fazendaId)
        .eq('ativo', true)
        .order('nome'),
      cliente
        .from('documento')
        .select('id, tipo, ano')
        .eq('fazenda_id', fazendaId)
        .eq('estado', 'publicado')
        .order('tipo'),
      lerLinhasDasEntregas(cliente, fazendaId),
    ]);
    const l = linhasDa(lotes);
    if (!l.ok) return falha(l.erro);
    const p = linhasDa(pastos);
    if (!p.ok) return falha(p.erro);
    const d = linhasDa(documentos);
    if (!d.ok) return falha(d.erro);
    if (!entregas.ok) return falha(entregas.erro);
    const nomesDePasto = new Map(p.valor.map((pasto) => [pasto.id, pasto.nome]));
    return {
      ok: true,
      valor: buscaDaFazenda({
        lotes: l.valor.map(({ local_tipo, local_id, ...lote }) => ({
          ...lote,
          pasto: local_tipo === 'pasto' ? { nome: nomesDePasto.get(local_id) ?? 'Pasto removido' } : null,
        })),
        pastos: p.valor,
        documentos: d.valor,
        entregas: entregasDaFazenda(entregas.valor).map((entrega) => ({
          id: entrega.id,
          titulo: entrega.titulo,
          detalhe: entrega.detalhe,
        })),
      }),
    };
  };
}
