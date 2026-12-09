import type { RepositorioDosAlertasDoMotor } from '@central/aplicacao';
import type { Json } from '@central/contratos';
import {
  ErroInterno,
  falha,
  sucesso,
  TIPOS_DO_ALERTA,
  type AlertaEsperado,
  type AlertaVigente,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

function tipoDoAlerta(valor: string): AlertaVigente['tipo'] {
  const tipo = TIPOS_DO_ALERTA.find((conhecido) => conhecido === valor);
  if (tipo === undefined) throw new ErroInterno(`alerta com tipo fora do motor: ${valor}`);
  return tipo;
}

function alertaParaOBanco(alerta: AlertaEsperado): Json {
  return {
    tipo: alerta.tipo,
    origem_id: alerta.origemId,
    gravidade: alerta.gravidade,
    titulo: alerta.titulo,
    detalhe: alerta.detalhe,
  };
}

async function lerAbertos(cliente: ClienteDoServidor, fazendaId: string) {
  const { data, error, status } = await cliente
    .from('alerta_da_fazenda')
    .select('id, tipo, origem_id')
    .eq('fazenda_id', fazendaId)
    .neq('situacao', 'fechado')
    .in('tipo', [...TIPOS_DO_ALERTA]);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.map((alerta) => ({
      id: alerta.id,
      tipo: tipoDoAlerta(alerta.tipo),
      origemId: alerta.origem_id,
    })),
  );
}

async function abrir({
  cliente,
  fazendaId,
  abertoEm,
  alertas,
}: {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly abertoEm: Date;
  readonly alertas: ReadonlyArray<AlertaEsperado>;
}) {
  const { data, error, status } = await cliente.rpc('abrir_alertas_do_motor', {
    p_fazenda_id: fazendaId,
    p_aberto_em: abertoEm.toISOString(),
    p_alertas: alertas.map(alertaParaOBanco),
  });
  return error === null ? sucesso(data) : falha(falhaDoSupabase(status));
}

async function fechar(cliente: ClienteDoServidor, ids: ReadonlyArray<string>) {
  const { data, error, status } = await cliente.rpc('fechar_alertas_do_motor', { p_ids: [...ids] });
  return error === null ? sucesso(data) : falha(falhaDoSupabase(status));
}

export function criarRepositorioDosAlertasDoMotorSupabase(cliente: ClienteDoServidor): RepositorioDosAlertasDoMotor {
  return {
    lerAbertos: (fazendaId) => lerAbertos(cliente, fazendaId),
    abrir: (fazendaId, abertoEm, alertas) => abrir({ cliente, fazendaId, abertoEm: new Date(abertoEm), alertas }),
    fechar: (ids) => fechar(cliente, ids),
  };
}
