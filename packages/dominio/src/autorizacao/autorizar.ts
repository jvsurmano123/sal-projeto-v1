import { falha, sucesso, type Resultado } from '../compartilhado/resultado';
import {
  MATRIZ_PADRAO_DE_PERMISSOES,
  type PapelDaMaxima,
  type PapelNaMatriz,
  type PerfilDaFazenda,
  type Permissao,
  type TipoDeAcao,
} from './matrizDePermissoes';

export type { PapelDaMaxima, PerfilDaFazenda, TipoDeAcao } from './matrizDePermissoes';

export type VinculoComAFazenda =
  | {
      readonly papel: 'usuario_fazenda';
      readonly fazendaId: string;
      readonly perfil: PerfilDaFazenda;
      readonly retiros: ReadonlyArray<string>;
    }
  | { readonly papel: 'dono_cliente' | PapelDaMaxima; readonly fazendaId: string };

export type UsuarioParaAutorizar = { readonly id: string; readonly vinculos: ReadonlyArray<VinculoComAFazenda> };

export type FazendaParaAutorizar = { readonly id: string };

export type AcaoNaFazenda =
  { readonly tipo: 'ver_a_fazenda' } | { readonly tipo: 'lancar_distribuicao'; readonly retiroId: string };

type ContextoDaRecusa = { readonly acao: TipoDeAcao; readonly fazendaId: string };

export type RecusaDeAutorizacao =
  | ({ readonly codigo: 'sem_vinculo_com_a_fazenda' } & ContextoDaRecusa)
  | ({ readonly codigo: 'acao_fora_do_perfil' } & ContextoDaRecusa)
  | ({ readonly codigo: 'retiro_fora_do_escopo'; readonly retiroId: string } & ContextoDaRecusa);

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
): RecusaDeAutorizacao {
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

export function autorizar(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNaFazenda,
  fazenda: FazendaParaAutorizar,
): Resultado<VinculoComAFazenda, RecusaDeAutorizacao> {
  const vinculosNaFazenda = usuario.vinculos.filter((vinculo) => vinculo.fazendaId === fazenda.id);
  const vinculoQuePermite = vinculosNaFazenda.find((vinculo) => vinculoPermite(vinculo, acao));
  if (vinculoQuePermite) {
    return sucesso(vinculoQuePermite);
  }
  return falha(recusar(vinculosNaFazenda, acao, fazenda.id));
}
