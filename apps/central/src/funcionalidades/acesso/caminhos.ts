export const CAMINHO_DE_ENTRAR = '/entrar';

export type MotivoDeEntrar = 'sessao_expirada';

const CAMINHO_INICIAL = '/';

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
  return parametros.get('motivo') === 'sessao_expirada' ? 'sessao_expirada' : undefined;
}
