import { sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { linhasDa, type Lido } from './consultasDaFazenda.ts';
import type { LinhaDaDistribuicao, LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';
import { reservatorioDoLancamento, textoDoPayload } from './payloadDaDistribuicao.ts';

const COLUNAS_DO_EVENTO = 'id, tipo, dia_fato, registrado_em, autor_id, situacao, payload';
const SITUACOES_DO_HISTORICO = ['aceito', 'em_revisao', 'aguardando_aprovacao'];

export type ConsultaDoAnteriorNoReservatorio = (
  cochoIds: ReadonlyArray<string>,
) => Promise<Lido<LinhaDaDistribuicao | null>>;

type EntradaDosAnteriores = Pick<LinhasDasDistribuicoes, 'eventos' | 'cochos'>;

function detalhesDo(payload: unknown): unknown {
  if (typeof payload !== 'object' || payload === null || !('detalhes' in payload)) return null;
  return Reflect.get(payload, 'detalhes');
}

export function temReservatorio(evento: Pick<LinhaDaDistribuicao, 'payload'>): boolean {
  return reservatorioDoLancamento(detalhesDo(evento.payload)).temReservatorio;
}

export function cochosDosPastosComReservatorio(entrada: EntradaDosAnteriores): ReadonlyArray<ReadonlyArray<string>> {
  const pastoDoCocho = new Map(entrada.cochos.map((cocho) => [cocho.id, cocho.pasto_id]));
  const pastos = new Set(
    entrada.eventos
      .filter(temReservatorio)
      .map((evento) => pastoDoCocho.get(textoDoPayload(evento.payload, 'cochoId') ?? ''))
      .filter((pasto) => pasto !== undefined),
  );
  return [...pastos].map((pasto) =>
    entrada.cochos.filter((cocho) => cocho.pasto_id === pasto).map((cocho) => cocho.id),
  );
}

export async function lerAnterioresDoReservatorio(
  consultar: ConsultaDoAnteriorNoReservatorio,
  entrada: EntradaDosAnteriores,
): Promise<Lido<ReadonlyArray<LinhaDaDistribuicao>>> {
  const lidos = await Promise.all(cochosDosPastosComReservatorio(entrada).map((cochoIds) => consultar(cochoIds)));
  const anteriores: LinhaDaDistribuicao[] = [];
  for (const lido of lidos) {
    if (!lido.ok) return lido;
    if (lido.valor !== null && temReservatorio(lido.valor)) anteriores.push(lido.valor);
  }
  return sucesso(anteriores);
}

export function consultaDoAnteriorNoSupabase(
  cliente: ClienteSupabase,
  fazendaId: string,
  inicio: string,
): ConsultaDoAnteriorNoReservatorio {
  return async (cochoIds) => {
    const lido = linhasDa(
      await cliente
        .from('distribuicao_valendo')
        .select(COLUNAS_DO_EVENTO)
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'distribuicao')
        .lt('dia_fato', inicio)
        .in('situacao', SITUACOES_DO_HISTORICO)
        .in('payload->>cochoId', [...cochoIds])
        .not('payload->detalhes->reservatorio->>sacosAntes', 'is', null)
        .order('dia_fato', { ascending: false })
        .order('registrado_em', { ascending: false })
        .order('id', { ascending: false })
        .limit(1),
    );
    return lido.ok ? sucesso(lido.valor[0] ?? null) : lido;
  };
}
