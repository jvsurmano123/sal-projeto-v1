import { describe, expect, it } from 'vitest';
import { criarEnviadorDeEmailEmMemoria } from '../../testes/enviadorDeEmailEmMemoria.ts';
import { criarEnviarConvitePorEmail } from './enviarConvitePorEmail.ts';

const CONVITE = {
  para: 'convidada@fazenda.com',
  quemConvidou: 'Diretoria',
  papel: 'consultor',
  regiao: 'Região Sul',
  link: 'https://app.maxima.test/convite/token-1',
  expiraEm: '2026-12-16T12:00:00.000Z',
};

describe('A8 · convite por e-mail', () => {
  it('com o envio configurado, manda o convite com o link e a validade', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria();
    const enviado = await criarEnviarConvitePorEmail({ enviador })(CONVITE);
    expect(enviado).toEqual({ enviado: true });
    expect(enviador.enviados).toHaveLength(1);
    expect(enviador.enviados[0]?.para).toBe('convidada@fazenda.com');
    expect(enviador.enviados[0]?.texto).toContain('https://app.maxima.test/convite/token-1');
    expect(enviador.enviados[0]?.texto).toContain('Região Sul');
  });

  it('sem chave, não envia e diz por quê: o convite continua para copiar o link', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria({ configurado: false });
    const enviado = await criarEnviarConvitePorEmail({ enviador })(CONVITE);
    expect(enviado).toEqual({ enviado: false, motivo: 'email_nao_configurado' });
    expect(enviador.enviados).toEqual([]);
  });

  it('falha do fornecedor não derruba o convite', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria({ falha: { codigo: 'falha_do_fornecedor', situacao: 500 } });
    const enviado = await criarEnviarConvitePorEmail({ enviador })(CONVITE);
    expect(enviado).toEqual({ enviado: false, motivo: 'falha_no_envio' });
  });
});
