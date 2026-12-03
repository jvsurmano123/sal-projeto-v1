const CONFLITO =
  'Outra pessoa alterou este documento enquanto você editava. Recarregue a página para ver a versão nova; nada foi sobrescrito.';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_conexao:
    'Sem sinal: o planejamento precisa de internet para salvar e publicar. Confira a conexão e tente de novo.',
  rascunho_desatualizado: CONFLITO,
  versao_desatualizada: CONFLITO,
  documento_travado: CONFLITO,
  sem_sessao: 'A sessão terminou. Entre de novo para continuar.',
  recomendacao_vazia: 'Escreva a recomendação do consultor antes de publicar.',
  sem_rascunho: 'Salve o rascunho antes de publicar.',
  conteudo_invalido: 'O planejamento não pode ser publicado assim: confira a recomendação.',
  vigencia_antes_da_versao_vigente: 'Já existe uma versão publicada com data depois de hoje: fale com o gestor.',
  acao_fora_do_perfil: 'Só o consultor responsável pela fazenda publica o planejamento forrageiro.',
  sem_vinculo_com_a_fazenda: 'Você não tem vínculo com esta fazenda.',
  grupo_da_curva_desconhecido: 'Uma curva de ganho não existe mais no padrão: escolha outra para o lote.',
  peso_de_venda_invalido: 'Um peso de venda está inválido: informe um número maior que zero.',
  ajuste_local_sem_justificativa: 'Escreva por que a fazenda foge do padrão Máxima.',
  ajuste_local_sem_valor: 'Mude pelo menos um valor antes de salvar o ajuste.',
  parametro_de_manejo_invalido: 'Um valor está fora do intervalo: use um percentual maior que 0 e menor que 100.',
  padrao_sem_versao_publicada: 'O padrão Máxima ainda não tem versão publicada: fale com a diretoria técnica.',
};

export function mensagemDaFalha(codigo: string): string {
  return MENSAGENS[codigo] ?? 'Não deu para concluir agora. Tente de novo em alguns minutos.';
}
