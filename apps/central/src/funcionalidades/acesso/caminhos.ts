export const CAMINHO_DE_ENTRAR = '/entrar';

export const CAMINHO_DO_CONSENTIMENTO = '/oauth/consentir';

export const CAMINHOS_DE_EXEMPLO_DO_ACESSO = {
  convite: '/convite',
  termo: '/termo-de-uso',
  cadastroAntigo: '/signup',
} as const;

export type MotivoDeEntrar = 'sessao_expirada' | 'codigos_errados';

const MOTIVOS: ReadonlyArray<MotivoDeEntrar> = ['sessao_expirada', 'codigos_errados'];

export const CAMINHO_INICIAL = '/';

export function enderecoDeEntrar(voltarPara: string, motivo?: MotivoDeEntrar): string {
  const parametros = new URLSearchParams();
  if (motivo !== undefined) parametros.set('motivo', motivo);
  if (voltarPara !== CAMINHO_INICIAL) parametros.set('voltar', voltarPara);
  const busca = parametros.toString();
  return busca === '' ? CAMINHO_DE_ENTRAR : `${CAMINHO_DE_ENTRAR}?${busca}`;
}

export function caminhoDeVolta(parametros: URLSearchParams): string {
  const pedido = parametros.get('voltar');
  const ehCaminhoInterno =
    pedido !== null && pedido.startsWith('/') && !pedido.startsWith('//') && !pedido.includes('\\');
  return ehCaminhoInterno && !pedido.startsWith(CAMINHO_DE_ENTRAR) ? pedido : CAMINHO_INICIAL;
}

export function motivoDeEntrar(parametros: URLSearchParams): MotivoDeEntrar | undefined {
  const pedido = parametros.get('motivo');
  return MOTIVOS.find((motivo) => motivo === pedido);
}

export const CAMINHOS_DA_SENHA = {
  esqueci: '/entrar/esqueci-a-senha',
  nova: '/entrar/nova-senha',
  primeiroAcesso: '/entrar/crie-sua-senha',
} as const;
