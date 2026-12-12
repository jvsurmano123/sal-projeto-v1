import type { FalhaDeConexao } from '@central/aplicacao';
import {
  criarDiaDaFazenda,
  ErroInterno,
  falha,
  FREQUENCIAS_DE_VISITA,
  sucesso,
  type ContratoParaAlerta,
  type DiaDaFazenda,
  type FrequenciaDeVisita,
  type LimitesDaRotina,
  type Resultado,
  type RotinaParaAlerta,
} from '@central/dominio';
import type { Json } from '@central/contratos';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

function dia(valor: string): DiaDaFazenda {
  const lido = criarDiaDaFazenda(valor);
  if (!lido.ok) throw new ErroInterno(`dia inválido na rotina do motor: ${valor}`);
  return lido.valor;
}

function frequenciaDaFazenda(fazendas: Json, fazendaId: string): FrequenciaDeVisita | null {
  if (!Array.isArray(fazendas)) return null;
  for (const item of fazendas) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    if (item['fazendaId'] !== fazendaId) continue;
    const frequencia = FREQUENCIAS_DE_VISITA.find((conhecida) => conhecida === item['frequencia']);
    return frequencia ?? null;
  }
  return null;
}

async function lerContrato(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<ContratoParaAlerta | null, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('contrato')
    .select('id, inicio, fim, fazendas')
    .eq('situacao', 'vigente')
    .contains('fazendas', [{ fazendaId }])
    .order('inicio', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) return falha(falhaDoSupabase(status));
  if (data === null) return sucesso(null);
  const frequencia = frequenciaDaFazenda(data.fazendas, fazendaId);
  if (frequencia === null) return sucesso(null);
  return sucesso({ contratoId: data.id, inicio: dia(data.inicio), fim: dia(data.fim), frequencia });
}

async function lerUltimaVisitaConcluida(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<DiaDaFazenda | null, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('visita')
    .select('dia')
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'concluida')
    .order('dia', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data === null ? null : dia(data.dia));
}

export async function lerRotina(
  cliente: ClienteDoServidor,
  fazendaId: string,
  limites: LimitesDaRotina,
): Promise<Resultado<RotinaParaAlerta, FalhaDeConexao>> {
  if (limites.renovacao === null && limites.frequencia === null) {
    return sucesso({ contrato: null, ultimaVisitaConcluida: null, limites });
  }
  const [contrato, ultimaVisita] = await Promise.all([
    lerContrato(cliente, fazendaId),
    lerUltimaVisitaConcluida(cliente, fazendaId),
  ]);
  if (!contrato.ok) return contrato;
  if (!ultimaVisita.ok) return ultimaVisita;
  return sucesso({ contrato: contrato.valor, ultimaVisitaConcluida: ultimaVisita.valor, limites });
}
