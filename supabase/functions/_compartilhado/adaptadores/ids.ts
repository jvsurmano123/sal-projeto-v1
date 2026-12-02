import type { GeradorDeId } from '@central/aplicacao';

export const novoIdDeRequisicao = (): string => crypto.randomUUID();

const BYTES_DO_UUID = 16;
const BYTES_DO_INSTANTE = 6;
const BYTE = 256;
const BASE_HEXADECIMAL = 16;
const POSICAO_DA_VERSAO = 6;
const POSICAO_DA_VARIANTE = 8;
const VERSAO_7 = 0x70;
const MASCARA_DA_VERSAO = 0x0f;
const VARIANTE_RFC = 0x80;
const MASCARA_DA_VARIANTE = 0x3f;
const GRUPOS = [8, 4, 4, 4, 12];

function hexadecimal(bytes: Uint8Array): string {
  const texto = [...bytes].map((byte) => byte.toString(BASE_HEXADECIMAL).padStart(2, '0')).join('');
  let inicio = 0;
  return GRUPOS.map((tamanho) => {
    const grupo = texto.slice(inicio, inicio + tamanho);
    inicio += tamanho;
    return grupo;
  }).join('-');
}

export function novoUuidV7(agoraEmMs: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(BYTES_DO_UUID));
  for (let indice = 0; indice < BYTES_DO_INSTANTE; indice += 1) {
    bytes[indice] = Math.floor(agoraEmMs / BYTE ** (BYTES_DO_INSTANTE - 1 - indice)) % BYTE;
  }
  bytes[POSICAO_DA_VERSAO] = ((bytes[POSICAO_DA_VERSAO] ?? 0) & MASCARA_DA_VERSAO) | VERSAO_7;
  bytes[POSICAO_DA_VARIANTE] = ((bytes[POSICAO_DA_VARIANTE] ?? 0) & MASCARA_DA_VARIANTE) | VARIANTE_RFC;
  return hexadecimal(bytes);
}

export const geradorDeIdDoServidor = { novoId: () => novoUuidV7() } satisfies GeradorDeId;
