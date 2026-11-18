import { useEffect, useState } from 'react';

/** Pausa depois da última tecla antes de consultar o servidor com o novo período. */
export const PAUSA_DO_PERIODO_MS = 400;

const ANO_MINIMO = 2000;
const ANO_MAXIMO = 2100;

/**
 * `true` para um dia completo e real no formato `AAAA-MM-DD` (o que o campo de
 * data devolve). Aceita só anos de 2000 a 2100: o campo emite `0002-11-01`,
 * `0020-11-01`... enquanto o ano está sendo digitado, e isso não é um período.
 */
export function ehDiaValido(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const ano = Number(valor.slice(0, 4));
  if (ano < ANO_MINIMO || ano > ANO_MAXIMO) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}

/** Período completo, real e na ordem certa (início não depois do fim). */
export function ehPeriodoValido(inicio: string, fim: string): boolean {
  return ehDiaValido(inicio) && ehDiaValido(fim) && inicio <= fim;
}

export interface PeriodoAplicado {
  inicio: string;
  fim: string;
}

/**
 * Período que de fato vai para a consulta, separado do que está nos campos.
 *
 * Os campos mostram o que o usuário digita, valor a valor. O período aplicado só
 * muda quando o que foi digitado forma um período válido E o usuário parou de
 * digitar por `PAUSA_DO_PERIODO_MS`. Valor incompleto, apagado ou invertido mantém
 * o último período válido: não consulta, não pisca e não apaga a tela.
 */
export function usePeriodoAplicado(inicioDigitado: string, fimDigitado: string): PeriodoAplicado {
  const [aplicado, setAplicado] = useState<PeriodoAplicado>({ inicio: inicioDigitado, fim: fimDigitado });

  useEffect(() => {
    if (!ehPeriodoValido(inicioDigitado, fimDigitado)) return;
    if (aplicado.inicio === inicioDigitado && aplicado.fim === fimDigitado) return;
    const timer = setTimeout(() => setAplicado({ inicio: inicioDigitado, fim: fimDigitado }), PAUSA_DO_PERIODO_MS);
    return () => clearTimeout(timer);
  }, [inicioDigitado, fimDigitado, aplicado.inicio, aplicado.fim]);

  return aplicado;
}
