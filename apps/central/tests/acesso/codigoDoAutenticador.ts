import { createHmac } from 'node:crypto';

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BITS_POR_LETRA = 5;
const BITS_POR_BYTE = 8;
const SEGUNDOS_POR_PASSO = 30;
const MILISSEGUNDOS_POR_SEGUNDO = 1000;
const DIGITOS = 6;
const MASCARA_DO_DESLOCAMENTO = 0x0f;
const MASCARA_SEM_SINAL = 0x7fffffff;

function decodificarBase32(segredo: string): Buffer {
  const bits = segredo
    .replace(/\s|=/g, '')
    .toUpperCase()
    .split('')
    .map((letra) => ALFABETO_BASE32.indexOf(letra).toString(2).padStart(BITS_POR_LETRA, '0'))
    .join('');
  const bytes: number[] = [];
  for (let inicio = 0; inicio + BITS_POR_BYTE <= bits.length; inicio += BITS_POR_BYTE) {
    bytes.push(parseInt(bits.slice(inicio, inicio + BITS_POR_BYTE), 2));
  }
  return Buffer.from(bytes);
}

export function codigoDoAutenticador(segredo: string, agoraEmMilissegundos: number): string {
  const passo = Buffer.alloc(BITS_POR_BYTE);
  passo.writeBigUInt64BE(BigInt(Math.floor(agoraEmMilissegundos / MILISSEGUNDOS_POR_SEGUNDO / SEGUNDOS_POR_PASSO)));
  const resumo = createHmac('sha1', decodificarBase32(segredo)).update(passo).digest();
  const deslocamento = (resumo.at(-1) ?? 0) & MASCARA_DO_DESLOCAMENTO;
  const numero = resumo.readUInt32BE(deslocamento) & MASCARA_SEM_SINAL;
  return String(numero % 10 ** DIGITOS).padStart(DIGITOS, '0');
}
