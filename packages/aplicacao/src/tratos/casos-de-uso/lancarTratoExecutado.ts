import {
  autorizar,
  criarDiaDaFazenda,
  criarEventoDoTratoExecutado,
  criarHectares,
  criarQuilos,
  falha,
  registrarTratoExecutado,
  sucesso,
  type ErroDeDiaDaFazenda,
  type ErroDeHectares,
  type ErroDeQuilos,
  type ErroDoEventoDoTratoExecutado,
  type ErroDoTratoExecutado,
  type TratoRegistrado,
  type EventoDoTratoExecutado,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { GeradorDeIdDeEvento, RegistradorDeEventos } from '../../campo/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { LeitorDosTratos, OperacaoNoCampo } from '../portas.ts';

export type ComandoDeLancarTratoExecutado = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly operacaoId: string;
  readonly pastoId: string;
  readonly dia: string;
  readonly areaFeita: number;
  readonly quantidade: number;
};

export type ErroDeLancarTratoExecutado =
  | RecusaNaFazenda
  | FalhaDeConexao
  | ErroDeDiaDaFazenda
  | ErroDeHectares
  | ErroDeQuilos
  | ErroDoTratoExecutado
  | ErroDoEventoDoTratoExecutado
  | { readonly codigo: 'operacao_nao_encontrada'; readonly fazendaId: string; readonly operacaoId: string };

export type DependenciasDeLancarTratoExecutado = {
  readonly tratos: LeitorDosTratos;
  readonly eventos: RegistradorDeEventos<EventoDoTratoExecutado>;
  readonly relogio: Relogio;
  readonly ids: GeradorDeIdDeEvento;
};

type Resposta = Promise<Resultado<EventoDoTratoExecutado, ErroDeLancarTratoExecutado>>;

async function lerOperacaoAutorizada(
  dependencias: DependenciasDeLancarTratoExecutado,
  comando: ComandoDeLancarTratoExecutado,
): Promise<Resultado<OperacaoNoCampo, ErroDeLancarTratoExecutado>> {
  const { usuario, fazendaId, operacaoId, pastoId } = comando;
  const lida = await dependencias.tratos.lerOperacaoVigente(fazendaId, operacaoId);
  if (!lida.ok) return lida;
  if (lida.valor === null) return falha({ codigo: 'operacao_nao_encontrada', fazendaId, operacaoId });
  const retiro = lida.valor.retiroDosPastos.find((doPasto) => doPasto.pastoId === pastoId);
  if (retiro === undefined) return falha({ codigo: 'pasto_fora_da_operacao', operacaoId, pastoId });
  const acao = { tipo: 'dar_baixa_de_tratos', retiroId: retiro.retiroId } as const;
  const autorizado = autorizar(usuario, acao, { id: fazendaId });
  if (!autorizado.ok) return autorizado;
  return sucesso(lida.valor);
}

async function gravarEvento(
  dependencias: DependenciasDeLancarTratoExecutado,
  noCampo: OperacaoNoCampo & { readonly fazendaId: string },
  registrado: TratoRegistrado,
): Resposta {
  const evento = criarEventoDoTratoExecutado({
    id: dependencias.ids.gerar(),
    agora: dependencias.relogio.agora(),
    fusoDaFazenda: noCampo.fusoDaFazenda,
    fazendaId: noCampo.fazendaId,
    registrado,
  });
  if (!evento.ok) return evento;
  const registro = await dependencias.eventos.registrar(evento.valor);
  return registro.ok ? evento : registro;
}

async function darBaixa(
  dependencias: DependenciasDeLancarTratoExecutado,
  comando: ComandoDeLancarTratoExecutado,
  noCampo: OperacaoNoCampo,
): Resposta {
  const dia = criarDiaDaFazenda(comando.dia);
  if (!dia.ok) return dia;
  const areaFeita = criarHectares(comando.areaFeita);
  if (!areaFeita.ok) return areaFeita;
  const quantidade = criarQuilos(comando.quantidade);
  if (!quantidade.ok) return quantidade;
  const executados = await dependencias.tratos.lerTratosExecutados(comando.fazendaId, comando.operacaoId);
  if (!executados.ok) return executados;
  const informado = {
    pastoId: comando.pastoId,
    dia: dia.valor,
    areaFeita: areaFeita.valor,
    quantidade: quantidade.valor,
  };
  const registrado = registrarTratoExecutado(noCampo.operacao, informado, executados.valor);
  if (!registrado.ok) return registrado;
  return gravarEvento(dependencias, { ...noCampo, fazendaId: comando.fazendaId }, registrado.valor);
}

export function criarLancarTratoExecutado(dependencias: DependenciasDeLancarTratoExecutado) {
  return async function lancarTratoExecutado(comando: ComandoDeLancarTratoExecutado): Resposta {
    const operacao = await lerOperacaoAutorizada(dependencias, comando);
    if (!operacao.ok) return operacao;
    return darBaixa(dependencias, comando, operacao.valor);
  };
}
