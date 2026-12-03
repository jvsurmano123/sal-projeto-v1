const CONFLITO =
  'Outra pessoa alterou este documento enquanto você editava. Recarregue a página para ver a versão nova; nada foi sobrescrito.';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: a lotação precisa de internet para salvar e publicar. Confira a conexão e tente de novo.',
  rascunho_desatualizado: CONFLITO,
  versao_desatualizada: CONFLITO,
  documento_travado: CONFLITO,
  sem_sessao: 'A sessão terminou. Entre de novo para continuar.',
  recomendacao_geral_vazia: 'Escreva a recomendação geral antes de publicar.',
  recomendacao_do_pasto_vazia: 'Uma recomendação de pasto está em branco: escreva ou apague o texto.',
  pasto_repetido_na_recomendacao: 'Há duas recomendações para o mesmo pasto: deixe uma só.',
  sem_rascunho: 'Salve o rascunho antes de publicar.',
  conteudo_invalido: 'A recomendação não pode ser publicada assim: confira os textos.',
  vigencia_antes_da_versao_vigente: 'Já existe uma versão publicada com data depois de hoje: fale com o gestor.',
  acao_fora_do_perfil: 'Só o consultor responsável pela fazenda publica a lotação.',
  sem_vinculo_com_a_fazenda: 'Você não tem vínculo com esta fazenda.',
};

export function mensagemDaFalha(codigo: string): string {
  return MENSAGENS[codigo] ?? 'Não deu para concluir agora. Tente de novo em alguns minutos.';
}
