import { describe, expect, it } from 'vitest';
import configuracao, { opcoesDoPwa, PORTA_DA_PREVIA, PORTA_DE_DESENVOLVIMENTO } from './vite.config';

const PORTA_DO_APP_ATUAL = 5173;

describe('D-703 · manual seção 18 ponto 6 · a Central roda num endereço separado do app atual', () => {
  it('o dev da Central usa porta própria, diferente da do app atual, e não troca de porta sozinho', () => {
    expect(PORTA_DE_DESENVOLVIMENTO).not.toBe(PORTA_DO_APP_ATUAL);
    expect(configuracao.server).toEqual({ port: PORTA_DE_DESENVOLVIMENTO, strictPort: true });
  });

  it('a prévia do build usa outra porta própria, fixa', () => {
    expect(new Set([PORTA_DO_APP_ATUAL, PORTA_DE_DESENVOLVIMENTO, PORTA_DA_PREVIA]).size).toBe(3);
    expect(configuracao.preview).toEqual({ port: PORTA_DA_PREVIA, strictPort: true });
  });
});

describe('D-703 · PWA da Central com service worker que abre sem rede', () => {
  it('o service worker é registrado pelo próprio build, sem código de tela', () => {
    expect(opcoesDoPwa.injectRegister).toBe('script-defer');
  });

  it('o service worker guarda o app inteiro e responde qualquer rota com o index.html quando não há rede', () => {
    expect(opcoesDoPwa.workbox.globPatterns).toEqual(['**/*.{js,css,html}']);
    expect(opcoesDoPwa.workbox.navigateFallback).toBe('index.html');
  });
});
