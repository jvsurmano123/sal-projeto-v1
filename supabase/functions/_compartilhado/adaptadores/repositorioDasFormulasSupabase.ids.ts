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
const BASE_DOS_IDS = `${hexAleatorio(8)}-0000-4000-8000`;

export const CNPJ_DO_CONTRATO = digitosAleatorios(14);

export const SENHA_DO_CONTRATO = hexAleatorio(24);

export function emailDoContrato(prefixo: string): string {
  return `${prefixo}-${SUFIXO}@contrato.teste`;
}

let contador = 0;

export function novoIdDoContrato(): string {
  contador += 1;
  return `${BASE_DOS_IDS}-${String(contador).padStart(12, '0')}`;
}

export function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Contrato das fórmulas: ${erro.message}`);
}
