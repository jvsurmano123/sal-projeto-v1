import type { ErroDaFuncao } from '@central/contratos';
import { falhaNaFuncao, type FalhaNaFuncao, type TipoDeFalha } from './resposta.ts';

export type ErroDoCasoDeUso = { readonly codigo: string };

const TIPO_DA_FALHA_PELO_CODIGO: Readonly<Partial<Record<string, TipoDeFalha>>> = {
  sem_vinculo_com_a_fazenda: 'sem_permissao',
  acao_fora_do_perfil: 'sem_permissao',
  acao_desligada_para_o_usuario: 'sem_permissao',
  retiro_fora_do_escopo: 'sem_permissao',
  acao_fora_do_papel_na_equipe: 'sem_permissao',
  senha_invalida: 'entrada_invalida',
  conta_existente: 'entrada_invalida',
  chave_reutilizada: 'conflito_de_versao',
  registro_desatualizado: 'conflito_de_versao',
  pedido_da_propria_pessoa: 'sem_permissao',
  titular_invalido: 'sem_permissao',
  segundo_fator_pendente: 'sem_permissao',
  pedido_ja_atendido: 'conflito_de_versao',
  lancamento_ja_recebido: 'conflito_de_versao',
  pedido_ja_aberto: 'conflito_de_versao',
  copia_ainda_indisponivel: 'conflito_de_versao',
  visita_de_outro_consultor: 'sem_permissao',
  despesa_de_outra_pessoa: 'sem_permissao',
  anexo_de_outra_pessoa: 'sem_permissao',
  chamado_de_outra_pessoa: 'sem_permissao',
  chamado_ja_respondido: 'conflito_de_versao',
  chamado_ja_tem_captura: 'conflito_de_versao',
  sem_permissao_para_valores: 'sem_permissao',
  despesa_ja_enviada: 'conflito_de_versao',
  nao_pode_decidir_o_proprio_lancamento: 'sem_permissao',
  transferencia_so_pelo_capataz_do_destino: 'sem_permissao',
  transferencia_para_retiro_sem_capataz: 'sem_permissao',
  transferencia_antes_dos_dois_dias: 'sem_permissao',
  transferencia_sem_retiro_de_destino: 'sem_permissao',
  compra_venda_abate_so_admin_ou_dono: 'sem_permissao',
  ajuste_de_estoque_so_gerente_ou_dono: 'sem_permissao',
  revisao_so_por_admin_ou_consultor: 'sem_permissao',
  sugestao_so_admin_ou_gerente: 'sem_permissao',
  sugestao_so_pela_equipe_maxima: 'sem_permissao',
  sem_permissao: 'sem_permissao',
  sugestao_ja_decidida: 'conflito_de_versao',
  sugestao_ja_aberta: 'conflito_de_versao',

  foto_de_outra_pessoa: 'sem_permissao',
  nao_e_o_responsavel: 'sem_permissao',
  resumo_mudou: 'conflito_de_versao',
  relatorio_mudou: 'conflito_de_versao',
  nao_muda_o_proprio_acesso: 'sem_permissao',
  fora_do_alcance_na_equipe_maxima: 'sem_permissao',
  rascunho_desatualizado: 'conflito_de_versao',
  documento_travado: 'conflito_de_versao',
  sem_conexao: 'defeito',
  falha_no_servidor: 'defeito',
  senha_fraca: 'entrada_invalida',
};

const CHAVES_DO_CAMPO = ['campo', 'classe', 'grupo', 'forrageira'] as const;

function ehErroDoCasoDeUso(valor: unknown): valor is ErroDoCasoDeUso {
  return typeof valor === 'object' && valor !== null && 'codigo' in valor && typeof valor.codigo === 'string';
}

function campoDoErro(erro: object): string | undefined {
  for (const chave of CHAVES_DO_CAMPO) {
    const valor: unknown = Reflect.get(erro, chave);
    if (typeof valor === 'string') return valor;
  }
  return undefined;
}

function erroDaFuncao(erro: ErroDoCasoDeUso): ErroDaFuncao {
  const motivo: unknown = Reflect.get(erro, 'motivo');
  const detalhe = ehErroDoCasoDeUso(motivo) ? motivo : undefined;
  const campo = campoDoErro(detalhe ?? erro);
  return {
    codigo: erro.codigo,
    ...(campo === undefined ? {} : { campo }),
    ...(detalhe === undefined ? {} : { detalhe: detalhe.codigo }),
  };
}

export function falhaDoCasoDeUso(erro: ErroDoCasoDeUso): FalhaNaFuncao {
  if (erro.codigo === 'senha_fraca') {
    return falhaNaFuncao('entrada_invalida', { codigo: 'senha_fraca', campo: 'novaSenha' });
  }
  const tipo = TIPO_DA_FALHA_PELO_CODIGO[erro.codigo] ?? 'regra';
  if (tipo === 'defeito') return falhaNaFuncao('defeito', { codigo: 'defeito_interno' });
  return falhaNaFuncao(tipo, erroDaFuncao(erro));
}
