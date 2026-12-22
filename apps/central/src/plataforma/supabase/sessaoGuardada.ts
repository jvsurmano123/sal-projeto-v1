export const CHAVE_DA_SESSAO_ABERTA = 'central:sessao-aberta';
const CHAVE_DA_PESSOA_DO_APARELHO = 'central:pessoa-do-aparelho';

const CHAVE_DA_SESSAO = /^sb-.+-auth-token$/;
const CHAVES_DA_SESSAO = /^sb-.+-auth-token(-user|-code-verifier)?$/;
const PRAZO_DA_SAIDA_EM_MS = 3000;

export type SaidaDaSessao = {
  readonly signOut: (opcoes?: { readonly scope: 'local' }) => Promise<{ readonly error: unknown }>;
};

function chavesQueCombinam(armazenamento: Storage, padrao: RegExp): ReadonlyArray<string> {
  return Array.from({ length: armazenamento.length }, (_, posicao) => armazenamento.key(posicao) ?? '').filter(
    (chave) => padrao.test(chave),
  );
}

function pessoaDoTexto(texto: string | null): string | null {
  try {
    const sessao: unknown = JSON.parse(texto ?? 'null');
    if (typeof sessao !== 'object' || sessao === null || !('user' in sessao)) return null;
    const { user } = sessao;
    if (typeof user !== 'object' || user === null || !('id' in user)) return null;
    return typeof user.id === 'string' ? user.id : null;
  } catch {
    return null;
  }
}

export function pessoaDaSessaoGuardada(armazenamento: Storage): string | null {
  const [chave] = chavesQueCombinam(armazenamento, CHAVE_DA_SESSAO);
  return chave === undefined ? null : pessoaDoTexto(armazenamento.getItem(chave));
}

export function lembrarPessoaDaSessao(armazenamento: Storage): void {
  const pessoa = pessoaDaSessaoGuardada(armazenamento);
  if (pessoa !== null) armazenamento.setItem(CHAVE_DA_PESSOA_DO_APARELHO, pessoa);
}

export function pessoaDoAparelho(armazenamento: Storage): string | null {
  return pessoaDaSessaoGuardada(armazenamento) ?? armazenamento.getItem(CHAVE_DA_PESSOA_DO_APARELHO);
}

function apagarSessaoGuardada(armazenamento: Storage): void {
  for (const chave of chavesQueCombinam(armazenamento, CHAVES_DA_SESSAO)) armazenamento.removeItem(chave);
}

function saiuSemErro(saida: ReturnType<SaidaDaSessao['signOut']>): Promise<boolean> {
  return saida.then(
    ({ error }) => error === null,
    () => false,
  );
}

async function terminarSaidaAtrasada(sessao: SaidaDaSessao, armazenamento: Storage): Promise<void> {
  const alguemEntrou = () => armazenamento.getItem(CHAVE_DA_SESSAO_ABERTA) !== null;
  if (alguemEntrou()) return;
  apagarSessaoGuardada(armazenamento);
  await saiuSemErro(sessao.signOut({ scope: 'local' }));
  if (!alguemEntrou()) apagarSessaoGuardada(armazenamento);
}

export async function encerrarSessaoNoAparelho(sessao: SaidaDaSessao, armazenamento: Storage): Promise<void> {
  armazenamento.removeItem(CHAVE_DA_SESSAO_ABERTA);
  armazenamento.removeItem(CHAVE_DA_PESSOA_DO_APARELHO);
  const saida = saiuSemErro(sessao.signOut({ scope: 'local' }));
  const prazo = new Promise<void>((resolver) => {
    setTimeout(resolver, PRAZO_DA_SAIDA_EM_MS);
  });
  await Promise.race([saida, prazo]);
  apagarSessaoGuardada(armazenamento);
  void saida.then((saiu) => (saiu ? undefined : terminarSaidaAtrasada(sessao, armazenamento)));
}
