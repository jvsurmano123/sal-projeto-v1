import type { Autenticador } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import type { AvisoNoAparelho } from '../funcionalidades/acesso/portas.ts';

export const avisoNoAparelhoIndisponivel: AvisoNoAparelho = {
  ler: () => Promise.resolve('indisponivel'),
  ligar: () => Promise.resolve(sucesso('indisponivel')),
  desligar: () => Promise.resolve(sucesso('indisponivel')),
  esquecerAoSair: () => Promise.resolve(),
  retomarPendencias: () => Promise.resolve(),
};

export function sairEsquecendoOAparelho(autenticador: Autenticador, avisoNoAparelho: AvisoNoAparelho) {
  return async () => {
    await avisoNoAparelho.esquecerAoSair().catch(() => undefined);
    await autenticador.sair();
  };
}

export function ligarSaidaDaCentral(autenticador: Autenticador, avisoNoAparelho?: AvisoNoAparelho) {
  const aviso = avisoNoAparelho ?? avisoNoAparelhoIndisponivel;
  return { sairDaCentral: sairEsquecendoOAparelho(autenticador, aviso), avisoNoAparelho: aviso };
}
