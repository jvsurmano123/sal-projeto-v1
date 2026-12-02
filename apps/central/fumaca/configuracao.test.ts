import { describe, expect, it } from 'vitest';
import { lerConfiguracaoDaFumaca } from './configuracao';

const CONFIGURACAO_VALIDA = {
  FUMACA_URL: 'https://central.exemplo.com.br/',
  FUMACA_EMAIL: 'fumaca@maxima.test',
  FUMACA_SENHA: 'senha-de-teste-da-fumaca',
  FUMACA_SEGREDO_TOTP: 'jbsw y3dp ehpk 3pxp',
};

describe('issue 356 · teste de fumaça contra a URL informada', () => {
  it('aceita a URL de produção em https e normaliza o endereço e a chave do autenticador', () => {
    expect(lerConfiguracaoDaFumaca(CONFIGURACAO_VALIDA)).toEqual({
      endereco: 'https://central.exemplo.com.br',
      email: 'fumaca@maxima.test',
      senha: 'senha-de-teste-da-fumaca',
      segredoDoAutenticador: 'JBSWY3DPEHPK3PXP',
      fazenda: undefined,
    });
  });

  it('aceita o nome da fazenda a abrir e um endereço local em http', () => {
    const configuracao = lerConfiguracaoDaFumaca({
      ...CONFIGURACAO_VALIDA,
      FUMACA_URL: 'http://localhost:5181',
      FUMACA_FAZENDA: 'Fazenda Serra Dourada',
    });
    expect(configuracao.endereco).toBe('http://localhost:5181');
    expect(configuracao.fazenda).toBe('Fazenda Serra Dourada');
  });

  it.each([
    ['http fora do localhost', 'http://central.exemplo.com.br'],
    ['endereço com caminho', 'https://central.exemplo.com.br/carteira'],
    ['texto que não é URL', 'central'],
  ])('recusa %s', (_caso, url) => {
    expect(() => lerConfiguracaoDaFumaca({ ...CONFIGURACAO_VALIDA, FUMACA_URL: url })).toThrow(/FUMACA_URL/);
  });

  it('lista todas as variáveis que faltam pelo nome, nunca pelo valor', () => {
    const tentar = () => lerConfiguracaoDaFumaca({ FUMACA_URL: 'https://central.exemplo.com.br', FUMACA_SENHA: '' });
    expect(tentar).toThrow(/FUMACA_EMAIL.*FUMACA_SENHA.*FUMACA_SEGREDO_TOTP/);
  });

  it('D-740 · recusa uma chave do autenticador que não é base32 sem mostrar a chave', () => {
    const tentar = () => lerConfiguracaoDaFumaca({ ...CONFIGURACAO_VALIDA, FUMACA_SEGREDO_TOTP: 'chave-errada-1890' });
    expect(tentar).toThrow(/FUMACA_SEGREDO_TOTP/);
    expect(tentar).not.toThrow(/chave-errada-1890/);
  });
});
