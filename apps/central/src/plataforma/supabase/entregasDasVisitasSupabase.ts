import type { FalhaDeConexao } from '@central/aplicacao';
import { esquemaDaEntregaDaVisita } from '@central/contratos';
import {
  falha,
  prazosDasEntregasDoPadrao,
  sucesso,
  type EntregaDaVisita,
  type Resultado,
  type VisitaSemRelatorio,
} from '@central/dominio';
import { z } from 'zod';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Lido<T> = Promise<Resultado<ReadonlyArray<T>, FalhaDeConexao>>;

const ANTES_DA_PRIMEIRA_VISITA = '2026-01-01';
const PRAZO_SEM_PADRAO_EM_DIAS = 7;
const CHAVE_DO_AJUSTE = 'entrega.relatorio_dias';

const esquemaDasVisitasConcluidas = z.object({
  ajustes: z.array(z.object({ fazenda_id: z.string(), chave: z.string(), valor: z.number() })),
  visitas: z.array(
    z.object({
      visita_id: z.string(),
      fazenda_id: z.string(),
      consultor_id: z.string(),
      dia: z.string(),
      relatorio_entregue_em: z.string().nullable(),
    }),
  ),
});

export type VisitasConcluidas = z.infer<typeof esquemaDasVisitasConcluidas>;

export function visitasQueFaltamEntregar(
  { ajustes, visitas }: VisitasConcluidas,
  prazoDoPadrao: number | null,
): ReadonlyArray<VisitaSemRelatorio> {
  const prazoDa = (fazendaId: string) =>
    ajustes.find(({ fazenda_id, chave, valor }) => fazenda_id === fazendaId && chave === CHAVE_DO_AJUSTE && valor > 0)
      ?.valor ??
    prazoDoPadrao ??
    PRAZO_SEM_PADRAO_EM_DIAS;
  return visitas
    .filter(({ relatorio_entregue_em }) => relatorio_entregue_em === null)
    .map((visita) => ({
      visitaId: visita.visita_id,
      fazendaId: visita.fazenda_id,
      consultorId: visita.consultor_id,
      dia: visita.dia,
      prazoEmDias: prazoDa(visita.fazenda_id),
    }));
}

async function lerPrazoDoPadrao(cliente: ClienteSupabase): Promise<Resultado<number | null, FalhaDeConexao>> {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'alertas').maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  const versaoId = versao.data?.id ?? null;
  if (versaoId === null) return sucesso(null);
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versaoId)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  return sucesso(prazosDasEntregasDoPadrao(documento.data?.conteudo)?.relatorioDias ?? null);
}

export async function lerVisitasSemRelatorio(cliente: ClienteSupabase): Lido<VisitaSemRelatorio> {
  const [prazo, concluidas] = await Promise.all([
    lerPrazoDoPadrao(cliente),
    cliente.rpc('entregas_da_regiao', { p_desde: ANTES_DA_PRIMEIRA_VISITA }),
  ]);
  if (!prazo.ok) return prazo;
  if (concluidas.error !== null) return falha(falhaDaConsulta(concluidas.status));
  const lidas = esquemaDasVisitasConcluidas.safeParse(concluidas.data);
  if (!lidas.success) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(visitasQueFaltamEntregar(lidas.data, prazo.valor));
}

type DocumentoLido = { readonly id: string; readonly visita_id: string | null };
type VersaoLida = { readonly id: string; readonly numero: number; readonly documento_id: string };
type LinhaDaEntrega = {
  readonly id: string;
  readonly documento_versao_id: string;
  readonly entregue_em: string;
  readonly arquivo_caminho: string;
  readonly relatorio?: unknown;
};

export function entregasPorVisita(lidas: {
  readonly documentos: ReadonlyArray<DocumentoLido>;
  readonly versoes: ReadonlyArray<VersaoLida>;
  readonly entregas: ReadonlyArray<LinhaDaEntrega>;
}): ReadonlyArray<EntregaDaVisita> {
  return lidas.entregas
    .flatMap((entrega) => {
      const versao = lidas.versoes.find(({ id }) => id === entrega.documento_versao_id);
      const documento = lidas.documentos.find(({ id }) => id === versao?.documento_id);
      const lida = esquemaDaEntregaDaVisita.safeParse({
        entregaId: entrega.id,
        visitaId: documento?.visita_id,
        versao: versao?.numero,
        entregueEm: entrega.entregue_em,
        caminho: entrega.arquivo_caminho,
        relatorio: entrega.relatorio ?? null,
      });
      return lida.success ? [lida.data] : [];
    })
    .toSorted((uma, outra) => outra.versao - uma.versao);
}

export async function lerEntregasDasVisitas(cliente: ClienteSupabase, fazendaId: string): Lido<EntregaDaVisita> {
  const documentos = await cliente
    .from('documento')
    .select('id, visita_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'relatorio_visita');
  if (documentos.error !== null) return falha(falhaDaConsulta(documentos.status));
  if (documentos.data.length === 0) return sucesso([]);
  const [versoes, entregas] = await Promise.all([
    cliente.from('documento_versao').select('id, numero, documento_id').eq('fazenda_id', fazendaId),
    cliente.from('entrega').select().eq('fazenda_id', fazendaId),
  ]);
  if (versoes.error !== null) return falha(falhaDaConsulta(versoes.status));
  if (entregas.error !== null) return falha(falhaDaConsulta(entregas.status));
  return sucesso(entregasPorVisita({ documentos: documentos.data, versoes: versoes.data, entregas: entregas.data }));
}
