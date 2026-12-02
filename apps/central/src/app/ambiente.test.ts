import { describe, expect, it } from 'vitest';
import { lerAmbiente } from './ambiente';

const COMPLETO = {
  VITE_SUPABASE_URL: ' http://127.0.0.1:54321 ',
  VITE_SUPABASE_ANON_KEY: 'chave-publica-de-teste',
  VITE_ENDERECO_DO_APP_ATUAL: 'https://app-atual.maxima.test/',
};

describe('ENG-082 · ENG-170 · a Central lê o endereço do Supabase e do app atual do ambiente do build', () => {
  it('lê as três variáveis, sem espaços nas pontas', () => {
    expect(lerAmbiente(COMPLETO)).toEqual({
      supabase: { url: 'http://127.0.0.1:54321', chavePublica: 'chave-publica-de-teste' },
      enderecoDoAppAtual: 'https://app-atual.maxima.test/',
    });
  });

  it('sem uma variável, falha dizendo qual falta', () => {
    expect(() => lerAmbiente({ ...COMPLETO, VITE_ENDERECO_DO_APP_ATUAL: '' })).toThrow(
      'Faltam variáveis de ambiente da Central: VITE_ENDERECO_DO_APP_ATUAL.',
    );
  });
});
