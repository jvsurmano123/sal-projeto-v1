import { describe, expect, it } from 'vitest';
import { caminhoDeVolta, enderecoDeEntrar, motivoDeEntrar } from './caminhos';

describe('T-009 · sessão expirada volta para a mesma página depois de entrar', () => {
  it('o endereço de entrar guarda a página, com a busca, e o motivo', () => {
    expect(enderecoDeEntrar('/fazendas/serra-dourada?aba=pan', 'sessao_expirada')).toBe(
      '/entrar?motivo=sessao_expirada&voltar=%2Ffazendas%2Fserra-dourada%3Faba%3Dpan',
    );
  });

  it('vindo do início, o endereço de entrar fica limpo', () => {
    expect(enderecoDeEntrar('/')).toBe('/entrar');
  });

  it('lê de volta a página guardada', () => {
    const parametros = new URL(`http://central.test${enderecoDeEntrar('/fazendas/1?aba=pan')}`).searchParams;

    expect(caminhoDeVolta(parametros)).toBe('/fazendas/1?aba=pan');
    expect(motivoDeEntrar(parametros)).toBeUndefined();
  });

  it('reconhece o motivo da sessão expirada', () => {
    expect(motivoDeEntrar(new URLSearchParams('motivo=sessao_expirada'))).toBe('sessao_expirada');
    expect(motivoDeEntrar(new URLSearchParams('motivo=outro'))).toBeUndefined();
  });

  it('D-740 · reconhece o motivo dos 5 códigos errados seguidos', () => {
    expect(motivoDeEntrar(new URLSearchParams('motivo=codigos_errados'))).toBe('codigos_errados');
  });

  it.each(['https://golpe.test', '//golpe.test/x', '/\\golpe.test', 'fazendas', '/entrar?voltar=/x'])(
    'ENG-172 · não volta para "%s": só caminho interno da Central',
    (voltar) => {
      expect(caminhoDeVolta(new URLSearchParams({ voltar }))).toBe('/');
    },
  );

  it('sem página guardada, volta ao início', () => {
    expect(caminhoDeVolta(new URLSearchParams())).toBe('/');
  });
});
