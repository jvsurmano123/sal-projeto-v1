import { criarClienteDoServidor } from './clienteDoServidor.ts';

export type ClienteDoContrato = ReturnType<typeof criarClienteDoServidor>;

function hexAleatorio(quantidade: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(quantidade));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function digitosAleatorios(quantidade: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(quantidade));
  return Array.from(bytes, (byte) => String(byte % 10)).join('');
}

const SUFIXO = hexAleatorio(4);

export const CNPJ_DO_CONTRATO = digitosAleatorios(14);

export const SENHA_DO_CONTRATO = hexAleatorio(24);

export function emailDoContrato(prefixo: string): string {
  return `${prefixo}-${SUFIXO}@contrato.teste`;
}

export function novoIdDoContrato(): string {
  return `${hexAleatorio(4)}-${hexAleatorio(2)}-4${hexAleatorio(2).slice(1)}-8${hexAleatorio(2).slice(1)}-${hexAleatorio(6)}`;
}

export function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato das fórmulas: ${erro.message}`);
}
