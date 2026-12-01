import { cdp } from 'vitest/browser';

export const corDoToken = (token: string) => {
  const amostra = document.createElement('span');
  amostra.style.color = `var(${token})`;
  document.body.append(amostra);
  const cor = getComputedStyle(amostra).color;
  amostra.remove();
  return cor;
};

export const emularMovimentoReduzido = (valor: 'reduce' | 'no-preference') =>
  cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: valor }] });
