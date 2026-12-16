import { sucesso, type Resultado } from '@central/dominio';
import { type LinhasDaCarga } from './cargaDaRegiao.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { todas, type FalhaDaConsultaDaGestao as Falha } from './consultaDaGestao.ts';
import { lerCustoDoMes } from './custoDoMesSupabase.ts';
import { lerEntregasDaRegiao, SEM_ENTREGAS } from './entregasDaEquipe.ts';
import { lerIndicadoresDaEquipe } from './indicadoresDaEquipe.ts';
import { lerNotasRapidas } from './notasRapidasDaRegiao.ts';
import type { LinhaDaResposta } from './satisfacaoDaRegiao.ts';
import { todasAsLinhasDosValores } from './valoresDoContratoSupabase.ts';

export async function lerCarga(cliente: ClienteSupabase): Promise<Resultado<LinhasDaCarga, Falha>> {
  const [visitas, capacidades, contratos, valores] = await Promise.all([
    todas(cliente.from('visita').select('consultor_id, fazenda_id, dia, situacao, checkin_em, checkout_em')),
    todas(cliente.from('capacidade_do_consultor').select('usuario_id, horas_por_mes, vigente_desde')),
    todas(cliente.from('contrato').select('id, cliente_id, versao')),
    todasAsLinhasDosValores(cliente),
  ]);
  if (!visitas.ok) return visitas;
  if (!capacidades.ok) return capacidades;
  if (!contratos.ok) return contratos;
  if (!valores.ok) return valores;
  return sucesso({
    visitas: visitas.valor,
    capacidades: capacidades.valor,
    contratos: contratos.valor,
    valores: valores.valor,
  });
}

export async function lerCargaComCusto(cliente: ClienteSupabase, hoje: string) {
  const [carga, custo] = await Promise.all([lerCarga(cliente), lerCustoDoMes(cliente, hoje)]);
  if (!carga.ok) return carga;
  if (!custo.ok) return custo;
  return sucesso({ ...carga.valor, custo: custo.valor });
}

export async function lerCargaEIndicadores(cliente: ClienteSupabase, hoje: string) {
  const [carga, indicadores, entregas] = await Promise.all([
    lerCargaComCusto(cliente, hoje),
    lerIndicadoresDaEquipe(cliente),
    lerEntregasDaRegiao(cliente, hoje),
  ]);
  if (!carga.ok) return carga;
  if (!indicadores.ok) return indicadores;
  return sucesso({
    carga: carga.valor,
    indicadores: indicadores.valor,
    entregas: entregas.ok ? entregas.valor : SEM_ENTREGAS,
  });
}

export function lerRespostas(cliente: ClienteSupabase) {
  return todas<LinhaDaResposta>(
    cliente
      .from('resposta_de_satisfacao')
      .select('id, cliente_id, respondente_id, nota, comentario, respondido_em, trimestre'),
  );
}

export async function lerRespostasENotas(cliente: ClienteSupabase, hoje: string) {
  const [respostas, notas] = await Promise.all([lerRespostas(cliente), lerNotasRapidas(cliente, hoje)]);
  if (!respostas.ok) return respostas;
  if (!notas.ok) return notas;
  return sucesso({ respostas: respostas.valor, notas: notas.valor });
}

export async function lerCargaERespostas(cliente: ClienteSupabase) {
  const [carga, respostas] = await Promise.all([lerCarga(cliente), lerRespostas(cliente)]);
  if (!carga.ok) return carga;
  if (!respostas.ok) return respostas;
  return sucesso({ carga: carga.valor, respostas: respostas.valor });
}
