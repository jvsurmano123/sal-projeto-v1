import { useState } from 'react';

export type TemaDoCampo = 'claro' | 'escuro';

const CHAVE_DO_TEMA = 'central:campo:tema';

function temaGuardado(): TemaDoCampo {
  try {
    return window.localStorage.getItem(CHAVE_DO_TEMA) === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

function aplicarTema(tema: TemaDoCampo): void {
  document.documentElement.classList.toggle('dark', tema === 'escuro');
  try {
    window.localStorage.setItem(CHAVE_DO_TEMA, tema);
  } catch {
    return;
  }
}

export function useTemaDoCampo() {
  const [tema, setTema] = useState<TemaDoCampo>(temaGuardado);
  return {
    tema,
    escolherTema: (novo: TemaDoCampo) => {
      aplicarTema(novo);
      setTema(novo);
    },
  };
}

export function aplicarTemaGuardado(): void {
  document.documentElement.classList.toggle('dark', temaGuardado() === 'escuro');
}
