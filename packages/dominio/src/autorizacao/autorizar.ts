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

export type ExcecoesDoUsuario = Readonly<Partial<Record<TipoDeAcao, 'liga' | 'desliga'>>>;

export type DecisaoDeAutorizacao = 'pode' | 'pode_com_aprovacao';

export type Autorizacao = { readonly decisao: DecisaoDeAutorizacao; readonly vinculo: VinculoComAFazenda };

export type VinculoComAFazenda =
  | {
      readonly papel: 'usuario_fazenda';
      readonly fazendaId: string;
      readonly perfil: PerfilDaFazenda;
      readonly retiros: ReadonlyArray<string>;
      readonly excecoes?: ExcecoesDoUsuario;
    }
  | { readonly papel: 'dono_cliente' | PapelDaMaxima; readonly fazendaId: string };

export type UsuarioParaAutorizar = {
  readonly id: string;
  readonly vinculos: ReadonlyArray<VinculoComAFazenda>;
  readonly equipeMaxima: ReadonlyArray<PapelNaEquipeMaxima>;
  readonly vinculosInativos?: ReadonlyArray<string>;
  readonly vinculosInativosEm?: Readonly<Record<string, string>>;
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
  | { readonly tipo: 'editar_formula' }
  | { readonly tipo: 'publicar_fechamento' }
  | { readonly tipo: 'editar_plano_tatico' }
  | { readonly tipo: 'publicar_plano_tatico' }
  | { readonly tipo: 'editar_calendario_sanitario' }
  | { readonly tipo: 'publicar_calendario_sanitario' }
  | { readonly tipo: 'editar_tratos' }
  | { readonly tipo: 'publicar_tratos' }
  | { readonly tipo: 'ajustar_parametros_do_pasto'; readonly justificativa: string }
  | { readonly tipo: 'ajustar_padrao_da_fazenda'; readonly justificativa: string }
  | { readonly tipo: 'registrar_vedacao' }
  | { readonly tipo: 'cadastrar_pasto' }
  | { readonly tipo: 'corrigir_categoria_do_lote' }
  | { readonly tipo: 'corrigir_evento'; readonly autorId: string; readonly mes: 'aberto' | 'fechado' }
  | { readonly tipo: 'anular_evento' }
  | { readonly tipo: 'lancar_rebanho'; readonly retiroId: string }
  | { readonly tipo: 'lancar_pasto_e_chuva'; readonly retiroId: string }
  | { readonly tipo: 'dar_baixa_sanitaria'; readonly retiroId: string }
  | { readonly tipo: 'dar_baixa_de_tratos'; readonly retiroId: string }
  | { readonly tipo: 'transferir_entre_pastos' }
  | { readonly tipo: 'transferir_no_mesmo_retiro' }
  | { readonly tipo: 'comprar_vender_ou_abater' }
  | { readonly tipo: 'lancar_batida' }
  | { readonly tipo: 'lancar_entrada_e_baixa_de_insumo' }
  | { readonly tipo: 'completar_preco_da_entrada' }
  | { readonly tipo: 'ajustar_estoque' }
  | { readonly tipo: 'gravar_saldo_inicial_da_implantacao' }
  | { readonly tipo: 'aprovar' }
  | { readonly tipo: 'ver_pbc_e_entregas' }
  | { readonly tipo: 'compartilhar_entrega' }
  | { readonly tipo: 'ver_valores_em_reais' }
  | { readonly tipo: 'marcar_acao_como_feita'; readonly responsavelId: string }
  | { readonly tipo: 'lancar_distribuicao_retroativa' }
  | { readonly tipo: 'configurar_cocho' }
  | { readonly tipo: 'visitar_fazenda' };

export type AcaoNosPadroesMaxima = { readonly tipo: TipoDeAcaoNosPadroesMaxima };

type ContextoDaRecusa = { readonly acao: TipoDeAcao; readonly fazendaId: string };

export type RecusaNaFazenda =
  | ({ readonly codigo: 'sem_vinculo_com_a_fazenda' } & ContextoDaRecusa)
  | ({ readonly codigo: 'acao_fora_do_perfil' } & ContextoDaRecusa)
  | ({ readonly codigo: 'retiro_fora_do_escopo'; readonly retiroId: string } & ContextoDaRecusa)
  | ({ readonly codigo: 'ajuste_local_sem_justificativa' } & ContextoDaRecusa)
  | ({ readonly codigo: 'evento_de_outra_pessoa' } & ContextoDaRecusa)
  | ({ readonly codigo: 'mes_fechado' } & ContextoDaRecusa)
  | ({ readonly codigo: 'acao_desligada_para_o_usuario' } & ContextoDaRecusa)
  | ({ readonly codigo: 'nao_e_o_responsavel' } & ContextoDaRecusa);

export type RecusaNosPadroesMaxima = {
  readonly codigo: 'acao_fora_do_papel_na_equipe';
  readonly acao: TipoDeAcaoNosPadroesMaxima;
};

export type RecusaDeAutorizacao = RecusaNaFazenda | RecusaNosPadroesMaxima;

function papelNaMatriz(vinculo: VinculoComAFazenda): PapelNaMatriz {
  return vinculo.papel === 'usuario_fazenda' ? vinculo.perfil : vinculo.papel;
}

function excecaoDoVinculo(vinculo: VinculoComAFazenda, acao: AcaoNaFazenda): 'liga' | 'desliga' | undefined {
  return vinculo.papel === 'usuario_fazenda' ? vinculo.excecoes?.[acao.tipo] : undefined;
}

function permissaoDoVinculo(vinculo: VinculoComAFazenda, acao: AcaoNaFazenda): Permissao {
  const excecao = excecaoDoVinculo(vinculo, acao);
  if (excecao !== undefined) {
    return excecao === 'liga' ? 'pode' : 'nao_pode';
  }
  return MATRIZ_PADRAO_DE_PERMISSOES[acao.tipo][papelNaMatriz(vinculo)];
}

function ehRetiroDoVinculo(vinculo: VinculoComAFazenda, acao: AcaoNaFazenda): boolean {
  return vinculo.papel === 'usuario_fazenda' && 'retiroId' in acao && vinculo.retiros.includes(acao.retiroId);
}

function ehProprioEventoNoMesAberto(usuarioId: string, acao: AcaoNaFazenda): boolean {
  return acao.tipo === 'corrigir_evento' && acao.autorId === usuarioId && acao.mes === 'aberto';
}

function ehResponsavel(usuarioId: string, acao: AcaoNaFazenda): boolean {
  return acao.tipo === 'marcar_acao_como_feita' && acao.responsavelId === usuarioId;
}

const CONDICAO_DA_PERMISSAO: Record<
  Permissao,
  (vinculo: VinculoComAFazenda, acao: AcaoNaFazenda, usuarioId: string) => DecisaoDeAutorizacao | undefined
> = {
  pode: () => 'pode',
  pode_com_aprovacao: () => 'pode_com_aprovacao',
  so_nos_retiros_dele: (vinculo, acao) => (ehRetiroDoVinculo(vinculo, acao) ? 'pode' : undefined),
  so_o_proprio_evento: (_, acao, usuarioId) => (ehProprioEventoNoMesAberto(usuarioId, acao) ? 'pode' : undefined),
  so_se_responsavel: (_, acao, usuarioId) => (ehResponsavel(usuarioId, acao) ? 'pode' : undefined),
  nao_pode: () => undefined,
};

function decisaoDoVinculo(
  vinculo: VinculoComAFazenda,
  acao: AcaoNaFazenda,
  usuarioId: string,
): DecisaoDeAutorizacao | undefined {
  return CONDICAO_DA_PERMISSAO[permissaoDoVinculo(vinculo, acao)](vinculo, acao, usuarioId);
}

function melhorAutorizacao(
  vinculos: ReadonlyArray<VinculoComAFazenda>,
  acao: AcaoNaFazenda,
  usuarioId: string,
): Autorizacao | undefined {
  const autorizacoes = vinculos.flatMap((vinculo) => {
    const decisao = decisaoDoVinculo(vinculo, acao, usuarioId);
    return decisao === undefined ? [] : [{ decisao, vinculo }];
  });
  return autorizacoes.find(({ decisao }) => decisao === 'pode') ?? autorizacoes[0];
}

function algumVinculoCom(
  vinculos: ReadonlyArray<VinculoComAFazenda>,
  acao: AcaoNaFazenda,
  permissao: Permissao,
): boolean {
  return vinculos.some((vinculo) => permissaoDoVinculo(vinculo, acao) === permissao);
}

function recusaDoProprioEvento(usuarioId: string, acao: AcaoNaFazenda): 'evento_de_outra_pessoa' | 'mes_fechado' {
  return acao.tipo === 'corrigir_evento' && acao.autorId !== usuarioId ? 'evento_de_outra_pessoa' : 'mes_fechado';
}

function recusar(
  vinculosNaFazenda: ReadonlyArray<VinculoComAFazenda>,
  acao: AcaoNaFazenda,
  { fazendaId, usuarioId }: { readonly fazendaId: string; readonly usuarioId: string },
): RecusaNaFazenda {
  const contexto = { acao: acao.tipo, fazendaId };
  if (vinculosNaFazenda.length === 0) {
    return { codigo: 'sem_vinculo_com_a_fazenda', ...contexto };
  }
  if (vinculosNaFazenda.some((vinculo) => excecaoDoVinculo(vinculo, acao) === 'desliga')) {
    return { codigo: 'acao_desligada_para_o_usuario', ...contexto };
  }
  if (algumVinculoCom(vinculosNaFazenda, acao, 'so_nos_retiros_dele') && 'retiroId' in acao) {
    return { codigo: 'retiro_fora_do_escopo', ...contexto, retiroId: acao.retiroId };
  }
  if (algumVinculoCom(vinculosNaFazenda, acao, 'so_o_proprio_evento')) {
    return { codigo: recusaDoProprioEvento(usuarioId, acao), ...contexto };
  }
  if (algumVinculoCom(vinculosNaFazenda, acao, 'so_se_responsavel')) {
    return { codigo: 'nao_e_o_responsavel', ...contexto };
  }
  return { codigo: 'acao_fora_do_perfil', ...contexto };
}

function faltaJustificativa(acao: AcaoNaFazenda): boolean {
  return 'justificativa' in acao && acao.justificativa.trim() === '';
}

const ACOES_EM_QUE_O_DESLIGADO_VALE_SOBRE_O_DONO: ReadonlySet<TipoDeAcao> = new Set(['ver_valores_em_reais']);

function vinculosQueValem(
  vinculosNaFazenda: ReadonlyArray<VinculoComAFazenda>,
  acao: AcaoNaFazenda,
): ReadonlyArray<VinculoComAFazenda> {
  const desligadaParaAPessoa =
    ACOES_EM_QUE_O_DESLIGADO_VALE_SOBRE_O_DONO.has(acao.tipo) &&
    vinculosNaFazenda.some((vinculo) => excecaoDoVinculo(vinculo, acao) === 'desliga');
  return desligadaParaAPessoa
    ? vinculosNaFazenda.filter((vinculo) => vinculo.papel !== 'dono_cliente')
    : vinculosNaFazenda;
}

function autorizarNaFazenda(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNaFazenda,
  fazendaId: string,
): Resultado<Autorizacao, RecusaNaFazenda> {
  const vinculosNaFazenda = usuario.vinculos.filter((vinculo) => vinculo.fazendaId === fazendaId);
  const autorizacao = melhorAutorizacao(vinculosQueValem(vinculosNaFazenda, acao), acao, usuario.id);
  if (autorizacao === undefined) {
    return falha(recusar(vinculosNaFazenda, acao, { fazendaId, usuarioId: usuario.id }));
  }
  if (faltaJustificativa(acao)) {
    return falha({ codigo: 'ajuste_local_sem_justificativa', acao: acao.tipo, fazendaId });
  }
  return sucesso(autorizacao);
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
): Resultado<Autorizacao, RecusaNaFazenda>;
export function autorizar(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNosPadroesMaxima,
): Resultado<PapelNaEquipeMaxima, RecusaNosPadroesMaxima>;
export function autorizar(
  usuario: UsuarioParaAutorizar,
  acao: AcaoNaFazenda | AcaoNosPadroesMaxima,
  fazenda?: FazendaParaAutorizar,
): Resultado<Autorizacao | PapelNaEquipeMaxima, RecusaDeAutorizacao> {
  if (ehAcaoNosPadroesMaxima(acao)) {
    return autorizarNosPadroesMaxima(usuario, acao);
  }
  return autorizarNaFazenda(usuario, acao, fazenda?.id ?? '');
}
