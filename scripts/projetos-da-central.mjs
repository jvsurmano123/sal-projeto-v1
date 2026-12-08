export const PROJETO_DE_PRODUCAO = 'ayilvxvjutisbaukhmyw';
export const PROJETO_DE_HOMOLOGACAO = 'znbkwjirbxcnujlgzkfa';
export const PROJETOS_DO_APP_ANTIGO = ['vyqhrmmhimrrmdufnzdn', 'omnbwnwskhckqgekqidx'];
export const PROJETOS_DA_CENTRAL = [PROJETO_DE_PRODUCAO, PROJETO_DE_HOMOLOGACAO];

export const urlDoProjeto = (ref) => `https://${ref}.supabase.co`;

export const motivoDoAppAntigo = (ref) =>
  PROJETOS_DO_APP_ANTIGO.includes(ref)
    ? `o projeto ${ref} é o do app antigo (D-1002): a Central tem o projeto de produção próprio, ${PROJETO_DE_PRODUCAO}.`
    : undefined;
