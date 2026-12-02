import { paraDiaDaFazenda, type Fuso } from '@central/dominio';
import type { Relogio } from '../compartilhado/portas.ts';

const DIGITOS_DO_ANO = 4;

export function criarAnoDoProximoPan(dependencias: { readonly relogio: Relogio; readonly fuso: Fuso }) {
  return function anoDoProximoPan(): number {
    const hoje = paraDiaDaFazenda(dependencias.relogio.agora(), dependencias.fuso);
    return Number(hoje.slice(0, DIGITOS_DO_ANO)) + 1;
  };
}
