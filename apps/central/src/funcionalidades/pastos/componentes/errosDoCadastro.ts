import type { PastoParaInativar } from '@central/dominio';
import { numero } from './formatos.ts';

export type CampoDoCadastro = 'nome' | 'retiroId' | 'areaFormada' | 'geral';

export type ErrosDoCadastro = Partial<Record<CampoDoCadastro, string>>;

const SEM_PERMISSAO = 'Só os consultores da fazenda cadastram e excluem pastos.';
const SEM_SINAL = 'Sem sinal: o cadastro do pasto precisa de internet. Confira a conexão e tente de novo.';
const FALHA_NO_CADASTRO = 'Não foi possível salvar o pasto agora. Confira os dados e tente de novo.';
const FALHA_NA_EXCLUSAO = 'Não foi possível excluir agora. Tente de novo em alguns minutos.';

const PASTO_COM_LOTE = 'Há pasto com lote ativo entre os marcados. Transfira ou encerre o lote antes de excluir.';

const ERROS_DO_CADASTRO: Readonly<Partial<Record<string, ErrosDoCadastro>>> = {
  nome_do_pasto_vazio: { nome: 'Informe o nome do pasto.' },
  retiro_desconhecido: { retiroId: 'Escolha um retiro da fazenda.' },
  area_formada_invalida: { areaFormada: 'Informe a área formada em hectares, maior que zero.' },
  sem_conexao: { geral: SEM_SINAL },
  sem_vinculo_com_a_fazenda: { geral: SEM_PERMISSAO },
  acao_fora_do_perfil: { geral: SEM_PERMISSAO },
  retiro_fora_do_escopo: { geral: SEM_PERMISSAO },
  ajuste_local_sem_justificativa: { geral: SEM_PERMISSAO },
  evento_de_outra_pessoa: { geral: SEM_PERMISSAO },
  mes_fechado: { geral: SEM_PERMISSAO },
  acao_desligada_para_o_usuario: { geral: 'O admin da fazenda desligou esta ação para você.' },
  nao_e_o_responsavel: { geral: 'Só o responsável pode fazer isso.' },
  pasto_nao_encontrado: { geral: FALHA_NO_CADASTRO },
  falha_no_servidor: { geral: FALHA_NO_CADASTRO },
};

export function errosDoCadastro(erro: { readonly codigo: string; readonly nome?: string }): ErrosDoCadastro {
  if (erro.codigo === 'nome_do_pasto_repetido') {
    const nome = erro.nome === undefined ? 'com este nome' : `“${erro.nome}”`;
    return { nome: `Já existe um pasto ${nome} nesta fazenda. Use outro nome.` };
  }
  return ERROS_DO_CADASTRO[erro.codigo] ?? { geral: FALHA_NO_CADASTRO };
}

const MENSAGENS_DA_INATIVACAO: Readonly<Partial<Record<string, string>>> = {
  sem_conexao: 'Sem sinal: excluir pasto precisa de internet. Confira a conexão e tente de novo.',
  nenhum_pasto_selecionado: 'Marque pelo menos um pasto para excluir.',
  sem_vinculo_com_a_fazenda: SEM_PERMISSAO,
  acao_fora_do_perfil: SEM_PERMISSAO,
  retiro_fora_do_escopo: SEM_PERMISSAO,
  ajuste_local_sem_justificativa: SEM_PERMISSAO,
  evento_de_outra_pessoa: SEM_PERMISSAO,
  mes_fechado: SEM_PERMISSAO,
  acao_desligada_para_o_usuario: 'O admin da fazenda desligou esta ação para você.',
  nao_e_o_responsavel: 'Só o responsável pode fazer isso.',
  pasto_nao_encontrado: FALHA_NA_EXCLUSAO,
  falha_no_servidor: FALHA_NA_EXCLUSAO,
};

export function mensagemDaInativacao(erro: {
  readonly codigo: string;
  readonly pastos?: ReadonlyArray<PastoParaInativar>;
}): string {
  if (erro.codigo !== 'pasto_com_animais') return MENSAGENS_DA_INATIVACAO[erro.codigo] ?? FALHA_NA_EXCLUSAO;
  if (erro.pastos === undefined || erro.pastos.length === 0) return PASTO_COM_LOTE;
  const nomes = erro.pastos.map((pasto) => pasto.nome).join(' e ');
  const cabecas = erro.pastos.reduce((total, pasto) => total + pasto.cabecas, 0);
  return `${nomes} ${erro.pastos.length === 1 ? 'tem lote' : 'têm lotes'} com animais (${numero(cabecas)} cab). Pastos com lote ativo impedem a exclusão: transfira ou encerre o lote antes.`;
}
