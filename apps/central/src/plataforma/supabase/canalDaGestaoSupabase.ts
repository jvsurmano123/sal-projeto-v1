import type {
  CanalDaGestao,
  CarteiraLiberada,
  ComandoDaSugestaoDoConsultor,
  EnvioDaEquipeMaxima,
  EnvioDaGestao,
  FalhaDoPedidoDeGestao,
} from '@central/aplicacao';
import {
  esquemaDaCarteiraLiberadaDaEquipeMaxima,
  esquemaDeRespostaDaFuncao,
  esquemaDoRegistroGravado,
} from '@central/contratos';
import { falha, sucesso, type ComandoDaEquipeMaxima, type Resultado } from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { criarCanalDoRelatorioDaVisitaSupabase } from './canalDoRelatorioDaVisitaSupabase.ts';
import { chamarFuncao } from './nucleo/chamarFuncao.ts';
import { criarPdfDoContratoSupabase } from './pdfDoContratoSupabase.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoRegistroGravado);
const esquemaDaRespostaDaEquipeMaxima = esquemaDeRespostaDaFuncao(esquemaDaCarteiraLiberadaDaEquipeMaxima);
const SEM_PERMISSAO = new Set([
  'sem_vinculo_com_a_fazenda',
  'acao_fora_do_perfil',
  'nao_autenticado',
  'nao_e_o_responsavel',
]);
const DESATUALIZADO = new Set(['registro_desatualizado', 'chave_reutilizada']);
const DEFEITO = new Set(['defeito_interno', 'falha_no_servidor']);

export function falhaDoCodigoDaGestao(codigo: string | undefined): FalhaDoPedidoDeGestao {
  if (codigo === undefined || DEFEITO.has(codigo)) return { codigo: 'falha_no_servidor' };
  if (SEM_PERMISSAO.has(codigo)) return { codigo: 'sem_permissao' };
  if (DESATUALIZADO.has(codigo)) return { codigo: 'registro_desatualizado' };
  return { codigo: 'recusado', motivo: codigo };
}

export async function falhaDaChamada(erro: unknown): Promise<FalhaDoPedidoDeGestao> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response)) {
    return { codigo: 'falha_no_servidor' };
  }
  const lida = esquemaDaResposta.safeParse(await erro.context.json().catch(() => undefined));
  return falhaDoCodigoDaGestao(lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined);
}

export async function enviarParaFuncao(cliente: ClienteSupabase, funcao: string, pedido: object): EnvioDaGestao {
  const chamada = await cliente.functions.invoke<unknown>(funcao, { body: { ...pedido } });
  const resposta: unknown = chamada.data;
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  const lida = esquemaDaResposta.safeParse(resposta);
  return lida.success && lida.data.ok ? sucesso(null) : falha({ codigo: 'falha_no_servidor' });
}

async function invocar(cliente: ClienteSupabase, funcao: string, corpo: object): EnvioDaGestao {
  const chamada = await cliente.functions.invoke<unknown>(funcao, { body: corpo });
  return chamada.error === null ? sucesso(null) : falha(await falhaDaChamada(chamada.error));
}

export function corpoDaAcaoNaSugestao(id: string, comando: ComandoDaSugestaoDoConsultor): object {
  if (comando.tipo === 'marcar') {
    return { acao: 'marcar', fazendaId: comando.fazendaId, eventoId: id, sacos: comando.sacos, motivo: comando.motivo };
  }
  if (comando.tipo === 'descartar') {
    return { acao: 'descartar', fazendaId: comando.fazendaId, sugestaoId: id, motivo: comando.motivo };
  }
  return { acao: 'sugerir', fazendaId: comando.fazendaId, sugestaoId: id, sacos: comando.sacos };
}

export function carteiraLiberadaDaEquipeMaxima(resposta: unknown): Resultado<CarteiraLiberada, FalhaDoPedidoDeGestao> {
  const lida = esquemaDaRespostaDaEquipeMaxima.safeParse(resposta);
  return lida.success && lida.data.ok ? sucesso(lida.data.dados) : falha({ codigo: 'falha_no_servidor' });
}

async function gerirEquipeMaximaPelaFuncao(
  cliente: ClienteSupabase,
  pedido: { readonly chave: string; readonly id: string; readonly comando: ComandoDaEquipeMaxima },
): EnvioDaEquipeMaxima {
  const chamada = await cliente.functions.invoke<unknown>('gerir-equipe-maxima', {
    body: { chave: pedido.chave, usuarioId: pedido.id, comando: pedido.comando },
  });
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  return carteiraLiberadaDaEquipeMaxima(chamada.data);
}

function canalDosCustosContratosERelatorios(cliente: ClienteSupabase) {
  return {
    definirCapacidadeECustoHora: (pedido: Parameters<NonNullable<CanalDaGestao['definirCapacidadeECustoHora']>>[0]) =>
      invocar(cliente, 'definir-capacidade-e-custo-hora', pedido),
    ...criarPdfDoContratoSupabase(cliente, falhaDaChamada),
    ...criarCanalDoRelatorioDaVisitaSupabase(cliente, { enviar: enviarParaFuncao, invocar, falhaDaChamada }),
  };
}

function comandosDaEquipeMaxima(cliente: ClienteSupabase): Pick<CanalDaGestao, 'gerirEquipeMaxima' | 'gerirRegiao'> {
  return {
    gerirEquipeMaxima: (pedido) => gerirEquipeMaximaPelaFuncao(cliente, pedido),
    gerirRegiao: ({ id, comando }) => invocar(cliente, 'gerir-regiao', { tipo: comando.tipo, id, nome: comando.nome }),
  };
}

export function criarCanalDaGestaoSupabase(cliente: ClienteSupabase): CanalDaGestao {
  return {
    enviarAcao: (pedido) => enviarParaFuncao(cliente, 'registrar-acao', pedido),
    enviarAlerta: (pedido) => enviarParaFuncao(cliente, 'tratar-alerta', pedido),
    enviarVisita: (pedido) => enviarParaFuncao(cliente, 'registrar-visita', pedido),
    enviarAprovacao: (pedido) => enviarParaFuncao(cliente, 'responder-aprovacao', pedido),
    enviarEquipe: (pedido) => enviarParaFuncao(cliente, 'gerir-equipe-fazenda', pedido),
    enviarContrato: (pedido) => enviarParaFuncao(cliente, 'gerir-contrato', pedido),
    enviarSatisfacao: (pedido) => enviarParaFuncao(cliente, 'responder-satisfacao', pedido),
    enviarCarteira: (pedido) => enviarParaFuncao(cliente, 'distribuir-carteira', pedido),
    decidirLancamento: ({ id, comando }) =>
      invocar(cliente, 'decidir-lancamento', {
        fazendaId: comando.fazendaId,
        eventoId: id,
        decisao: comando.decisao,
        motivo: comando.motivo,
        ...(comando.decisao === 'ajustado' && comando.payloadAjustado !== undefined
          ? { ajuste: { payload: comando.payloadAjustado } }
          : {}),
      }),
    decidirSugestao: ({ id, comando }) =>
      enviarParaFuncao(cliente, 'decidir-sugestao', {
        fazendaId: comando.fazendaId,
        sugestaoId: id,
        decisao: comando.decisao,
        motivo: comando.motivo,
      }),
    agirNaSugestao: ({ id, comando }) =>
      enviarParaFuncao(cliente, 'enviar-sugestao', corpoDaAcaoNaSugestao(id, comando)),
    decidirDespesa: async ({ chave, despesaId, tipo, motivo }) => {
      const chamada = await chamarFuncao(cliente, 'decidir-despesa', {
        chave,
        id: despesaId,
        comando: tipo === 'aprovar' ? { tipo: 'aprovar' } : { tipo: 'recusar', motivo: motivo ?? '' },
      });
      return chamada.ok ? sucesso(null) : falha(falhaDoCodigoDaGestao(chamada.erro.codigo));
    },
    gerirRetiro: ({ id, comando, chave }) => enviarParaFuncao(cliente, 'gerir-retiro', { chave, id, comando }),
    enviarPasto: async ({ id, comando, chave }) =>
      invocar(cliente, 'guardar-pasto', {
        chave,
        modo: comando.modo,
        pastoId: comando.pastoId ?? id,
        fazendaId: comando.fazendaId,
        retiroId: comando.retiroId,
        nome: comando.nome,
        areaFormada: comando.areaHa,
        areaCalculadaHa: comando.areaCalculadaHa ?? null,
        valeACalculada: comando.valeACalculada ?? false,
      }),
    inativarPastos: ({ comando, chave }) => invocar(cliente, 'inativar-pastos', { chave, ...comando }),
    guardarGeometria: ({ comando, chave }) => invocar(cliente, 'guardar-geometria-pasto', { chave, ...comando }),
    gerirEstrutura: ({ id, comando, chave }) => enviarParaFuncao(cliente, 'gerir-estrutura', { chave, id, comando }),
    definirCapatazes: ({ id, comando, chave }) =>
      enviarParaFuncao(cliente, 'definir-capatazes', { chave, id, comando }),
    ...comandosDaEquipeMaxima(cliente),
    enviarComentario: ({ chave, id, comando }) => enviarParaFuncao(cliente, 'comentar-acao', { chave, id, comando }),
    ...canalDosCustosContratosERelatorios(cliente),
  };
}
