import { describe, expect, it } from 'vitest';
import { DOMINIO_INTERNO } from '@central/dominio';
import { verificarContratoDoEnviadorDeEmail } from './contratoDoEnviadorDeEmail.ts';
import { criarEnviadorDeEmailEmMemoria } from './enviadorDeEmailEmMemoria.ts';

describe('D-1000 · enviador de e-mail com o adaptador em memória', () => {
  it('cumpre o contrato da porta', async () => {
    await verificarContratoDoEnviadorDeEmail(() => criarEnviadorDeEmailEmMemoria());
  });

  it('sem configuração, responde email_nao_configurado e não finge que enviou', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria({ configurado: false });

    const resultado = await enviador.enviar({ para: 'pessoa@fazenda.teste', assunto: 'Oi', texto: 'Oi' });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'email_nao_configurado' } });
    expect(enviador.enviados).toHaveLength(0);
  });

  it('recusa o domínio interno antes de qualquer configuração', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria({ configurado: false });

    const resultado = await enviador.enviar({ para: `pessoa@${DOMINIO_INTERNO}`, assunto: 'Oi', texto: 'Oi' });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'destinatario_interno' } });
  });
});
