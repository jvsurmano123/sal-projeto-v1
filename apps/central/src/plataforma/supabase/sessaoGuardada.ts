export const CHAVE_DA_SESSAO_ABERTA = 'central:sessao-aberta';
const CHAVE_DA_PESSOA_DO_APARELHO = 'central:pessoa-do-aparelho';

const CHAVE_DA_SESSAO = /^sb-.+-auth-token$/;
const CHAVES_DA_SESSAO = /^sb-.+-auth-token(-user|-code-verifier)?$/;
const PRAZO_DA_SAIDA_EM_MS = 3000;

export type SaidaDaSessao = {
  readonly signOut: (opcoes?: { readonly scope: 'local' }) => Promise<{ readonly error: unknown }>;
};

type CriadorDaSaida = (sessaoGuardada: string) => SaidaDaSessao;

const saidasSeparadas = new WeakMap<SaidaDaSessao, CriadorDaSaida>();

export function sairEmSeparado(sessao: SaidaDaSessao, criar: CriadorDaSaida): void {
  saidasSeparadas.set(sessao, criar);
}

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

function saidaDaSessaoGuardada(sessao: SaidaDaSessao, armazenamento: Storage): SaidaDaSessao | null {
  const criar = saidasSeparadas.get(sessao);
  if (criar === undefined) return sessao;
  const [chave] = chavesQueCombinam(armazenamento, CHAVE_DA_SESSAO);
  const guardada = chave === undefined ? null : armazenamento.getItem(chave);
  return guardada === null ? null : criar(guardada);
}

export async function encerrarSessaoNoAparelho(sessao: SaidaDaSessao, armazenamento: Storage): Promise<void> {
  const saida = saidaDaSessaoGuardada(sessao, armazenamento);
  armazenamento.removeItem(CHAVE_DA_SESSAO_ABERTA);
  armazenamento.removeItem(CHAVE_DA_PESSOA_DO_APARELHO);
  apagarSessaoGuardada(armazenamento);
  if (saida === null) return;
  const prazo = new Promise<void>((resolver) => {
    setTimeout(resolver, PRAZO_DA_SAIDA_EM_MS);
  });
  const encerrada = saida.signOut({ scope: 'local' }).then(
    () => undefined,
    () => undefined,
  );
  await Promise.race([encerrada, prazo]);
}
