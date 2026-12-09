import type { CofreDeCredenciais } from '@central/aplicacao';

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(texto: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return hex(new Uint8Array(resumo));
}

const LIMITE_DO_SORTEIO = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;

function sortearCodigo(): string {
  const valores = new Uint32Array(1);
  let valor = 0;
  do {
    crypto.getRandomValues(valores);
    valor = valores[0] ?? 0;
  } while (valor >= LIMITE_DO_SORTEIO);
  return String(valor % 1_000_000).padStart(6, '0');
}

export function criarCofreDeCredenciaisDoServidor(chaveDeServico: string): CofreDeCredenciais & {
  readonly resumirRede: (rede: string) => Promise<string>;
} {
  return {
    sortearSenha: () => Promise.resolve(hex(crypto.getRandomValues(new Uint8Array(24)))),
    sortearCodigo,
    resumirCodigo: (codigo) => sha256(`codigo:${codigo}:${chaveDeServico}`),
    resumirRede: (rede) => sha256(`rede:${rede}:${chaveDeServico}`),
  };
}
