import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { PapelNaEquipeMaxima } from './acessoACentral.ts';
import {
  MATRIZ_DOS_PADROES_MAXIMA,
  MATRIZ_PADRAO_DE_PERMISSOES,
  type PapelDaMaxima,
  type PapelNaMatriz,
  type PerfilDaFazenda,
  type Permissao,
  type TipoDeAcao,
  type TipoDeAcaoNosPadroesMaxima,
} from './matrizDePermissoes.ts';

export type { PapelDaMaxima, PerfilDaFazenda, TipoDeAcao, TipoDeAcaoNosPadroesMaxima } from './matrizDePermissoes.ts';

export type VinculoComAFazenda =
  | {
      readonly papel: 'usuario_fazenda';
      readonly fazendaId: string;
      readonly perfil: PerfilDaFazenda;
      readonly retiros: ReadonlyArray<string>;
    }
  | { readonly papel: 'dono_cliente' | PapelDaMaxima; readonly fazendaId: string };

export type UsuarioParaAutorizar = {
  readonly id: string;
  readonly vinculos: ReadonlyArray<VinculoComAFazenda>;
  readonly equipeMaxima: ReadonlyArray<PapelNaEquipeMaxima>;
};

export type FazendaParaAutorizar = { readonly id: string };

export type AcaoNaFazenda =
  | { readonly tipo: 'ver_a_fazenda' }
  | { readonly tipo: 'lancar_distribuicao'; readonly retiroId: string }
  | { readonly tipo: 'editar_lotacao' }
  | { readonly tipo: 'publicar_lotacao' }
  | { readonly tipo: 'editar_planejamento_forrageiro' }
  | { readonly tipo: 'publicar_planejamento_forrageiro' }
  | { readonly tipo: 'editar_pan' }
  | { readonly tipo: 'publicar_pan' }
  | { readonly tipo: 'ajustar_parametros_do_pasto'; readonly justificativa: string }
  | { readonly tipo: 'ajustar_padrao_da_fazenda'; readonly justificativa: string }
  | { readonly tipo: 'registrar_vedacao' }
  | { readonly tipo: 'corrigir_categoria_do_lote' }
  | { readonly tipo: 'dar_baixa_sanitaria'; readonly retiroId: string }
  | { readonly tipo: 'lancar_trato_executado'; readonly retiroId: string };

export type AcaoNosPadroesMaxima = { readonly tipo: TipoDeAcaoNosPadroesMaxima };

type ContextoDaRecusa = { readonly acao: TipoDeAcao; readonly fazendaId: string };

export type RecusaNaFazenda =
  | ({ readonly codigo: 'sem_vinculo_com_a_fazenda' } & ContextoDaRecusa)
  | ({ readonly codigo: 'acao_fora_do_perfil' } & ContextoDaRecusa)
  | ({ readonly codigo: 'retiro_fora_do_escopo'; readonly retiroId: string } & ContextoDaRecusa)
  | ({ readonly codigo: 'ajuste_local_sem_justificativa' } & ContextoDaRecusa);

export type RecusaNosPadroesMaxima = {
  readonly codigo: 'acao_fora_do_papel_na_equipe';
  readonly acao: TipoDeAcaoNosPadroesMaxima;
};

export type RecusaDeAutorizacao = RecusaNaFazenda | RecusaNosPadroesMaxima;

function papelNaMatriz(vinculo: VinculoComAFazenda): PapelNaMatriz {
  return vinculo.papel === 'usuario_fazenda' ? vinculo.perfil : vinculo.papel;
}

function permissaoDoVinculo(vinculo: VinculoComAFazenda, acao: AcaoNaFazenda): Permissao {
  return MATRIZ_PADRAO_DE_PERMISSOES[acao.tipo][papelNaMatriz(vinculo)];
}

function ehRetiroDoVinculo(vinculo: VinculoComAFazenda, acao: AcaoNaFazenda): boolean {
  return vinculo.papel === 'usuario_fazenda' && 'retiroId' in acao && vinculo.retiros.includes(acao.retiroId);
}

function vinculoPermite(vinculo: VinculoComAFazenda, acao: AcaoNaFazenda): boolean {
  const permissao = permissaoDoVinculo(vinculo, acao);
  return permissao === 'pode' || (permissao === 'so_nos_retiros_dele' && ehRetiroDoVinculo(vinculo, acao));
}

function recusar(
  vinculosNaFazenda: ReadonlyArray<VinculoComAFazenda>,
  acao: AcaoNaFazenda,
  fazendaId: string,
): RecusaNaFazenda {
  const contexto = { acao: acao.tipo, fazendaId };
  if (vinculosNaFazenda.length === 0) {
    return { codigo: 'sem_vinculo_com_a_fazenda', ...contexto };
  }
  const limitadoAoRetiro = vinculosNaFazenda.some(
    (vinculo) => permissaoDoVinculo(vinculo, acao) === 'so_nos_retiros_dele',
  );
  if (limitadoAoRetiro && 'retiroId' in acao) {
    return { codigo: 'retiro_fora_do_escopo', ...contexto, retiroId: acao.retiroId };
  }
  return { codigo: 'acao_fora_do_perfil', ...contexto };
}

function faltaJustificativa(acao: AcaoNaFazenda): boolean {
  return 'justificativa' in acao && acao.justificativa.trim() === '';
}

function autorizarNaFazenda(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNaFazenda,
  fazendaId: string,
): Resultado<VinculoComAFazenda, RecusaNaFazenda> {
  const vinculosNaFazenda = usuario.vinculos.filter((vinculo) => vinculo.fazendaId === fazendaId);
  const vinculoQuePermite = vinculosNaFazenda.find((vinculo) => vinculoPermite(vinculo, acao));
  if (vinculoQuePermite === undefined) {
    return falha(recusar(vinculosNaFazenda, acao, fazendaId));
  }
  if (faltaJustificativa(acao)) {
    return falha({ codigo: 'ajuste_local_sem_justificativa', acao: acao.tipo, fazendaId });
  }
  return sucesso(vinculoQuePermite);
}

function autorizarNosPadroesMaxima(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNosPadroesMaxima,
): Resultado<PapelNaEquipeMaxima, RecusaNosPadroesMaxima> {
  const papelQuePermite = usuario.equipeMaxima.find((papel) => MATRIZ_DOS_PADROES_MAXIMA[acao.tipo][papel] === 'pode');
  if (papelQuePermite === undefined) {
    return falha({ codigo: 'acao_fora_do_papel_na_equipe', acao: acao.tipo });
  }
  return sucesso(papelQuePermite);
}

function ehAcaoNosPadroesMaxima(acao: AcaoNaFazenda | AcaoNosPadroesMaxima): acao is AcaoNosPadroesMaxima {
  return acao.tipo in MATRIZ_DOS_PADROES_MAXIMA;
}

export function autorizar(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNaFazenda,
  fazenda: FazendaParaAutorizar,
): Resultado<VinculoComAFazenda, RecusaNaFazenda>;
export function autorizar(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNosPadroesMaxima,
): Resultado<PapelNaEquipeMaxima, RecusaNosPadroesMaxima>;
export function autorizar(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNaFazenda | AcaoNosPadroesMaxima,
  fazenda?: FazendaParaAutorizar,
): Resultado<VinculoComAFazenda | PapelNaEquipeMaxima, RecusaDeAutorizacao> {
  if (ehAcaoNosPadroesMaxima(acao)) {
    return autorizarNosPadroesMaxima(usuario, acao);
  }
  return autorizarNaFazenda(usuario, acao, fazenda?.id ?? '');
}
