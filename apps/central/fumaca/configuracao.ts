export type ConfiguracaoDaFumaca = {
  readonly endereco: string;
  readonly email: string;
  readonly senha: string;
  readonly segredoDoAutenticador: string;
  readonly fazenda: string | undefined;
};

type Ambiente = Readonly<Record<string, string | undefined>>;

const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1']);
const SEGREDO_EM_BASE32 = /^[A-Z2-7]{16,}=*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function enderecoValido(valor: string): string | undefined {
  let endereco: URL;
  try {
    endereco = new URL(valor);
  } catch {
    return undefined;
  }
  const seguro =
    endereco.protocol === 'https:' || (endereco.protocol === 'http:' && HOSTS_LOCAIS.has(endereco.hostname));
  return seguro && endereco.pathname === '/' && endereco.search === '' ? endereco.origin : undefined;
}

function preenchido(ambiente: Ambiente, nome: string): string {
  return (ambiente[nome] ?? '').trim();
}

export function lerConfiguracaoDaFumaca(ambiente: Ambiente): ConfiguracaoDaFumaca {
  const endereco = enderecoValido(preenchido(ambiente, 'FUMACA_URL'));
  const email = preenchido(ambiente, 'FUMACA_EMAIL');
  const senha = ambiente['FUMACA_SENHA'] ?? '';
  const segredo = preenchido(ambiente, 'FUMACA_SEGREDO_TOTP').replace(/\s/g, '').toUpperCase();
  const fazenda = preenchido(ambiente, 'FUMACA_FAZENDA');

  const problemas = [
    endereco === undefined ? 'FUMACA_URL (https:// e só o endereço, sem caminho; http só em localhost)' : '',
    EMAIL.test(email) ? '' : 'FUMACA_EMAIL (e-mail de quem é da equipe Máxima e tem fazenda na carteira)',
    senha === '' ? 'FUMACA_SENHA' : '',
    SEGREDO_EM_BASE32.test(segredo) ? '' : 'FUMACA_SEGREDO_TOTP (a chave do app autenticador, em base32)',
  ].filter((problema) => problema !== '');

  if (endereco === undefined || problemas.length > 0) {
    throw new Error(`O teste de fumaça precisa de: ${problemas.join('; ')}. Veja docs/deploy-ambientes.md.`);
  }
  return { endereco, email, senha, segredoDoAutenticador: segredo, fazenda: fazenda === '' ? undefined : fazenda };
}
