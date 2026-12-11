import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { inicioDoMesSeguinte } from './competencia.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export type DespesaAprovada = {
  readonly id: string;
  readonly dia: string;
  readonly categoria: string;
  readonly detalhe: string;
  readonly valor: number;
  readonly fotoRef: string | null;
  readonly visitaId: string | null;
};

export type FalhaDaLeitura = { readonly codigo: string };

const COLUNAS_DA_DESPESA = 'id, dia, categoria, detalhe, valor, foto_ref, visita_id';

export async function lerDespesasAprovadas(
  cliente: ClienteDoServidor,
  consultorId: string,
  mes: string,
): Promise<Resultado<ReadonlyArray<DespesaAprovada>, FalhaDaLeitura>> {
  const { data, error, status } = await cliente
    .from('despesa_do_consultor')
    .select(COLUNAS_DA_DESPESA)
    .eq('consultor_id', consultorId)
    .eq('situacao', 'aprovada')
    .gte('dia', mes)
    .lt('dia', inicioDoMesSeguinte(mes))
    .order('dia');
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.map((linha) => ({
      id: linha.id,
      dia: linha.dia,
      categoria: linha.categoria,
      detalhe: linha.detalhe,
      valor: linha.valor ?? 0,
      fotoRef: linha.foto_ref,
      visitaId: linha.visita_id,
    })),
  );
}

async function nomesPorFazenda(
  cliente: ClienteDoServidor,
  fazendas: ReadonlyArray<string>,
): Promise<ReadonlyMap<string, string>> {
  const lidas = await cliente
    .from('fazenda')
    .select('id, nome')
    .in('id', [...fazendas]);
  if (lidas.error !== null) return new Map();
  return new Map(lidas.data.map((fazenda) => [fazenda.id, fazenda.nome]));
}

export async function lerNomesDasVisitas(
  cliente: ClienteDoServidor,
  visitas: ReadonlyArray<string>,
): Promise<ReadonlyMap<string, string>> {
  const nomes = new Map<string, string>();
  if (visitas.length === 0) return nomes;
  const { data, error } = await cliente
    .from('visita')
    .select('id, fazenda_id')
    .in('id', [...visitas]);
  if (error !== null) return nomes;
  const porFazenda = await nomesPorFazenda(cliente, [...new Set(data.map((visita) => visita.fazenda_id))]);
  for (const visita of data) nomes.set(visita.id, porFazenda.get(visita.fazenda_id) ?? 'Fazenda');
  return nomes;
}

export async function lerNomeDoConsultor(cliente: ClienteDoServidor, consultorId: string): Promise<string> {
  const { data } = await cliente.from('usuario').select('nome').eq('id', consultorId).maybeSingle();
  return data?.nome ?? 'Consultor';
}

export async function lerNomeDoCliente(cliente: ClienteDoServidor, clienteId: string): Promise<string> {
  const { data } = await cliente.from('cliente').select('nome').eq('id', clienteId).maybeSingle();
  return data?.nome ?? 'Cliente';
}
