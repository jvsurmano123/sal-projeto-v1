import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { exigirPapel, type ContextoDoComando, type RecusaDoComando } from './registro.ts';

export const FREQUENCIAS_DE_VISITA = ['semanal', 'quinzenal', 'mensal', 'bimestral'] as const;
export const SITUACOES_DO_CONTRATO = ['vigente', 'encerrado'] as const;

export type FazendaDoContrato = {
  readonly fazendaId: string;
  readonly frequencia: (typeof FREQUENCIAS_DE_VISITA)[number];
};

export type Contrato = {
  readonly id: string;
  readonly clienteId: string;
  readonly versao: number;
  readonly inicio: string;
  readonly fim: string;
  readonly renovacao: 'automatica' | 'manual';
  readonly fazendas: ReadonlyArray<FazendaDoContrato>;
  readonly mensalidade: number | null;
  readonly situacao: (typeof SITUACOES_DO_CONTRATO)[number];
};

export type DadosDoContrato = Pick<Contrato, 'id' | 'clienteId' | 'inicio' | 'fim' | 'renovacao' | 'fazendas'> & {
  readonly mensalidade?: number | undefined;
};

export type ComandoDoContrato =
  | { readonly tipo: 'criar'; readonly contrato: DadosDoContrato }
  | { readonly tipo: 'editar'; readonly contrato: DadosDoContrato }
  | { readonly tipo: 'renovar'; readonly fim: string; readonly mensalidade?: number | undefined }
  | { readonly tipo: 'reajustar'; readonly mensalidade: number; readonly vigenteDesde: string }
  | { readonly tipo: 'encerrar' };

export type RecusaDoContrato =
  | RecusaDoComando
  | { readonly codigo: 'contrato_sem_fazenda' }
  | { readonly codigo: 'contrato_com_fim_antes_do_inicio' }
  | { readonly codigo: 'contrato_com_reajuste_fora_da_vigencia' };

export type ContratoValorVersionado = {
  readonly versao: number;
  readonly mensalidade: number;
  readonly vigenteDesde: string | null;
};

type Decisao = Resultado<Contrato, RecusaDoContrato>;

const QUEM_CUIDA_DO_CONTRATO = ['gestor_regiao', 'diretoria'] as const;
const QUEM_DEFINE_A_MENSALIDADE = ['diretoria'] as const;
const MS_POR_DIA = 86_400_000;

export function contratoRecusaDeQuemCuida(
  autor: UsuarioParaAutorizar,
  fazendas: ReadonlyArray<FazendaDoContrato>,
): RecusaDoContrato | null {
  if (fazendas.length === 0) return { codigo: 'contrato_sem_fazenda' };
  for (const { fazendaId } of fazendas) {
    const permitido = exigirPapel(autor, fazendaId, QUEM_CUIDA_DO_CONTRATO);
    if (!permitido.ok) return permitido.erro;
  }
  return null;
}

function mandaMensalidade(comando: ComandoDoContrato): boolean {
  if (comando.tipo === 'reajustar') return true;
  if (comando.tipo === 'renovar') return comando.mensalidade !== undefined;
  if (comando.tipo === 'criar') return comando.contrato.mensalidade !== undefined;
  return false;
}

export function contratoRecusaDaMensalidade(
  autor: UsuarioParaAutorizar,
  fazendas: ReadonlyArray<FazendaDoContrato>,
  comando: ComandoDoContrato,
): RecusaDoContrato | null {
  if (!mandaMensalidade(comando)) return null;
  for (const { fazendaId } of fazendas) {
    const permitido = exigirPapel(autor, fazendaId, QUEM_DEFINE_A_MENSALIDADE);
    if (!permitido.ok) return { codigo: 'acao_fora_do_perfil' };
  }
  return null;
}

function comVigenciaValida(contrato: Contrato): Decisao {
  return contrato.fim > contrato.inicio ? sucesso(contrato) : falha({ codigo: 'contrato_com_fim_antes_do_inicio' });
}

function mudar(atual: Contrato, comando: Exclude<ComandoDoContrato, { tipo: 'criar' }>): Contrato {
  const versao = atual.versao + 1;
  switch (comando.tipo) {
    case 'editar':
      return {
        ...comando.contrato,
        id: atual.id,
        clienteId: atual.clienteId,
        versao,
        situacao: atual.situacao,
        mensalidade: atual.mensalidade,
      };
    case 'renovar':
      return {
        ...atual,
        versao,
        inicio: atual.fim,
        fim: comando.fim,
        mensalidade: comando.mensalidade ?? atual.mensalidade,
      };
    case 'reajustar':
      return { ...atual, versao, mensalidade: comando.mensalidade };
    case 'encerrar':
      return { ...atual, versao, situacao: 'encerrado' };
  }
}

function decidirCriacao(novo: DadosDoContrato, autor: UsuarioParaAutorizar, comando: ComandoDoContrato): Decisao {
  const recusa =
    contratoRecusaDeQuemCuida(autor, novo.fazendas) ?? contratoRecusaDaMensalidade(autor, novo.fazendas, comando);
  if (recusa !== null) return falha(recusa);
  return comVigenciaValida({ ...novo, mensalidade: novo.mensalidade ?? null, versao: 1, situacao: 'vigente' });
}

type Mudanca = { readonly atual: Contrato; readonly mudado: Contrato; readonly comando: ComandoDoContrato };

function recusaDaMudanca({ atual, mudado, comando }: Mudanca, autor: UsuarioParaAutorizar): RecusaDoContrato | null {
  return (
    contratoRecusaDeQuemCuida(autor, atual.fazendas) ??
    contratoRecusaDeQuemCuida(autor, mudado.fazendas) ??
    contratoRecusaDaMensalidade(autor, atual.fazendas, comando)
  );
}

export function decidirContrato(
  atual: Contrato | null,
  comando: ComandoDoContrato,
  { autor }: ContextoDoComando,
): Decisao {
  if (comando.tipo === 'criar') return decidirCriacao(comando.contrato, autor, comando);
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const mudado = mudar(atual, comando);
  const recusa = recusaDaMudanca({ atual, mudado, comando }, autor);
  if (recusa !== null) return falha(recusa);
  if (atual.situacao !== 'vigente') return falha({ codigo: 'situacao_nao_permite' });
  const recusaDoReajuste = recusaDoReajusteForaDaVigencia(atual, comando);
  return recusaDoReajuste === null ? comVigenciaValida(mudado) : falha(recusaDoReajuste);
}

function recusaDoReajusteForaDaVigencia(atual: Contrato, comando: ComandoDoContrato): RecusaDoContrato | null {
  if (comando.tipo !== 'reajustar') return null;
  const { vigenteDesde } = comando;
  return vigenteDesde >= atual.inicio && vigenteDesde < atual.fim
    ? null
    : { codigo: 'contrato_com_reajuste_fora_da_vigencia' };
}

function emOrdemDeVersao(valores: ReadonlyArray<ContratoValorVersionado>): ReadonlyArray<ContratoValorVersionado> {
  return valores.toSorted((a, b) => a.versao - b.versao);
}

function valeNoDia(valor: ContratoValorVersionado, dia: string): boolean {
  return valor.vigenteDesde === null || valor.vigenteDesde <= dia;
}

export function contratoHistoricoDosValores(
  valores: ReadonlyArray<ContratoValorVersionado>,
): ReadonlyArray<ContratoValorVersionado> {
  return emOrdemDeVersao(valores).filter((valor, posicao, ordenados) => {
    const anterior = ordenados[posicao - 1];
    return (
      anterior === undefined ||
      anterior.mensalidade !== valor.mensalidade ||
      anterior.vigenteDesde !== valor.vigenteDesde
    );
  });
}

export function contratoMensalidadeNoDia(valores: ReadonlyArray<ContratoValorVersionado>, dia: string): number | null {
  const validos = emOrdemDeVersao(valores).filter((valor) => valeNoDia(valor, dia));
  return validos.at(-1)?.mensalidade ?? null;
}

export function contratoReajusteAgendado(
  valores: ReadonlyArray<ContratoValorVersionado>,
  dia: string,
): ContratoValorVersionado | null {
  const ultimo = emOrdemDeVersao(valores).at(-1);
  return ultimo === undefined || valeNoDia(ultimo, dia) ? null : ultimo;
}

export function diasAteRenovar(fim: string, hoje: string): number {
  return Math.round((Date.parse(fim) - Date.parse(hoje)) / MS_POR_DIA);
}

export function estaPertoDeRenovar(fim: string, hoje: string, diasDoAviso: number | null): boolean {
  return diasDoAviso !== null && diasAteRenovar(fim, hoje) <= diasDoAviso;
}
