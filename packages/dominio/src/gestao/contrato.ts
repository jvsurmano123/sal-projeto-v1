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
  readonly mensalidade: number;
  readonly situacao: (typeof SITUACOES_DO_CONTRATO)[number];
};

export type DadosDoContrato = Pick<
  Contrato,
  'id' | 'clienteId' | 'inicio' | 'fim' | 'renovacao' | 'fazendas' | 'mensalidade'
>;

export type ComandoDoContrato =
  | { readonly tipo: 'criar'; readonly contrato: DadosDoContrato }
  | { readonly tipo: 'editar'; readonly contrato: DadosDoContrato }
  | { readonly tipo: 'renovar'; readonly fim: string; readonly mensalidade: number }
  | { readonly tipo: 'encerrar' };

export type RecusaDoContrato =
  | RecusaDoComando
  | { readonly codigo: 'contrato_sem_fazenda' }
  | { readonly codigo: 'contrato_com_fim_antes_do_inicio' };

type Decisao = Resultado<Contrato, RecusaDoContrato>;

const QUEM_CUIDA_DO_CONTRATO = ['gestor_regiao', 'diretoria'] as const;
const DIAS_DO_AVISO_DE_RENOVACAO = 90;
const MS_POR_DIA = 86_400_000;

function recusaDeQuem(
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

function comVigenciaValida(contrato: Contrato): Decisao {
  return contrato.fim > contrato.inicio ? sucesso(contrato) : falha({ codigo: 'contrato_com_fim_antes_do_inicio' });
}

function mudar(atual: Contrato, comando: Exclude<ComandoDoContrato, { tipo: 'criar' }>): Contrato {
  const versao = atual.versao + 1;
  switch (comando.tipo) {
    case 'editar':
      return { ...comando.contrato, id: atual.id, clienteId: atual.clienteId, versao, situacao: atual.situacao };
    case 'renovar':
      return { ...atual, versao, inicio: atual.fim, fim: comando.fim, mensalidade: comando.mensalidade };
    case 'encerrar':
      return { ...atual, versao, situacao: 'encerrado' };
  }
}

export function decidirContrato(
  atual: Contrato | null,
  comando: ComandoDoContrato,
  { autor }: ContextoDoComando,
): Decisao {
  if (comando.tipo === 'criar') {
    const recusa = recusaDeQuem(autor, comando.contrato.fazendas);
    return recusa === null ? comVigenciaValida({ ...comando.contrato, versao: 1, situacao: 'vigente' }) : falha(recusa);
  }
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const mudado = mudar(atual, comando);
  const recusa = recusaDeQuem(autor, atual.fazendas) ?? recusaDeQuem(autor, mudado.fazendas);
  if (recusa !== null) return falha(recusa);
  return atual.situacao === 'vigente' ? comVigenciaValida(mudado) : falha({ codigo: 'situacao_nao_permite' });
}

export function diasAteRenovar(fim: string, hoje: string): number {
  return Math.round((Date.parse(fim) - Date.parse(hoje)) / MS_POR_DIA);
}

export function estaPertoDeRenovar(fim: string, hoje: string): boolean {
  return diasAteRenovar(fim, hoje) <= DIAS_DO_AVISO_DE_RENOVACAO;
}
