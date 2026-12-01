import { cdp } from 'vitest/browser';

export const corCalculada = (cor: string) => {
  const amostra = document.createElement('span');
  amostra.style.color = cor;
  document.body.append(amostra);
  const calculada = getComputedStyle(amostra).color;
  amostra.remove();
  return calculada;
};

export const corDoToken = (token: string) => corCalculada(`var(${token})`);

export const emularMovimentoReduzido = (valor: 'reduce' | 'no-preference') =>
  cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: valor }] });
