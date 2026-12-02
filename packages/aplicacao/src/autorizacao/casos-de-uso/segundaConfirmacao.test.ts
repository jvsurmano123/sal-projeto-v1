import { describe, expect, it } from 'vitest';
import { falha, paraInstante } from '@central/dominio';
import { criarAutenticadorEmMemoria, criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
  CODIGOS_DE_RESERVA_EM_MEMORIA,
  criarConfiancaEmMemoria,
  criarSegundoFatorEmMemoria,
  type OpcoesDoSegundoFatorEmMemoria,
} from '../../testes/segundoFatorEmMemoria.ts';
import { criarConfirmarConfiguracaoDoSegundoFator } from './configurarSegundoFator.ts';
import { criarConfirmarSegundoFator } from './confirmarSegundoFator.ts';
import { criarUsarCodigoDeReserva } from './usarCodigoDeReserva.ts';

const CONSULTOR = 'usuario-consultor';
const AGORA = paraInstante(Date.parse('2026-12-02T15:00:00Z'));

function montarCenario(segundoFator: Omit<OpcoesDoSegundoFatorEmMemoria, 'relogio'> = {}) {
  const relogio = criarRelogioEmMemoria(AGORA);
  const autenticador = criarAutenticadorEmMemoria({
    contas: [],
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR } },
  });
  const fator = criarSegundoFatorEmMemoria({ relogio, ...segundoFator });
  const confianca = criarConfiancaEmMemoria();
  const dependencias = { autenticador, segundoFator: fator, confianca, relogio };
  return {
    autenticador,
    fator,
    confianca,
    confirmarSegundoFator: criarConfirmarSegundoFator(dependencias),
    confirmarConfiguracao: criarConfirmarConfiguracaoDoSegundoFator(dependencias),
    usarCodigoDeReserva: criarUsarCodigoDeReserva(dependencias),
  };
}

describe('D-740 · T-004 · configurar com QR code e confirmar com o primeiro código', () => {
  it('o primeiro código certo liga o autenticador e devolve os 8 códigos de reserva uma única vez', async () => {
    const { fator, confirmarConfiguracao } = montarCenario();
    const configuracao = await fator.iniciarConfiguracao();
    if (!configuracao.ok) throw new Error('configuração em memória não falha');

    const resultado = await confirmarConfiguracao({
      fatorId: configuracao.valor.fatorId,
      codigo: '123 456',
      errosAnteriores: 0,
    });

    expect(resultado).toEqual({ ok: true, valor: { tipo: 'gerados', codigos: CODIGOS_DE_RESERVA_EM_MEMORIA } });
    expect(CODIGOS_DE_RESERVA_EM_MEMORIA).toHaveLength(8);
    expect(fator.autenticadorConfirmado()).toBe(true);
  });

  it('primeiro código errado não liga o autenticador e conta o erro', async () => {
    const { fator, confirmarConfiguracao } = montarCenario();
    const configuracao = await fator.iniciarConfiguracao();
    if (!configuracao.ok) throw new Error('configuração em memória não falha');

    const resultado = await confirmarConfiguracao({
      fatorId: configuracao.valor.fatorId,
      codigo: '000000',
      errosAnteriores: 0,
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'codigo_errado', errosSeguidos: 1 } });
    expect(fator.autenticadorConfirmado()).toBe(false);
  });

  it('se os códigos de reserva não forem gerados, o autenticador fica ligado e a tela avisa', async () => {
    const { fator, autenticador } = montarCenario();
    const configuracao = await fator.iniciarConfiguracao();
    if (!configuracao.ok) throw new Error('configuração em memória não falha');
    const geracaoQueFalha = {
      ...fator,
      gerarCodigosDeReserva: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    };
    const confirmar = criarConfirmarConfiguracaoDoSegundoFator({
      autenticador,
      segundoFator: geracaoQueFalha,
    });

    const resultado = await confirmar({
      fatorId: configuracao.valor.fatorId,
      codigo: CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
      errosAnteriores: 0,
    });

    expect(resultado).toEqual({ ok: true, valor: { tipo: 'nao_gerados' } });
  });
});

describe('D-740 · T-004 · digitar o código do app autenticador', () => {
  it('código certo confirma a sessão sem marcar o aparelho como de confiança', async () => {
    const { confirmarSegundoFator, confianca } = montarCenario({ autenticadorConfirmado: true });

    const resultado = await confirmarSegundoFator({
      codigo: CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
      confiarNoAparelho: false,
      errosAnteriores: 0,
    });

    expect(resultado).toEqual({ ok: true, valor: null });
    expect(confianca.confiancas()).toEqual({});
  });

  it('"Confiar neste aparelho por 30 dias" guarda a confiança da pessoa até 30 dias depois', async () => {
    const { confirmarSegundoFator, confianca } = montarCenario({ autenticadorConfirmado: true });

    await confirmarSegundoFator({
      codigo: CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
      confiarNoAparelho: true,
      errosAnteriores: 0,
    });

    expect(confianca.confiancas()).toEqual({ [CONSULTOR]: Date.parse('2027-01-01T15:00:00Z') });
  });

  it('código incompleto é recusado sem gastar uma tentativa', async () => {
    const { confirmarSegundoFator } = montarCenario({ autenticadorConfirmado: true });

    expect(await confirmarSegundoFator({ codigo: '12345', confiarNoAparelho: false, errosAnteriores: 4 })).toEqual({
      ok: false,
      erro: { codigo: 'codigo_incompleto' },
    });
  });

  it('código errado conta os erros seguidos', async () => {
    const { confirmarSegundoFator, autenticador } = montarCenario({ autenticadorConfirmado: true });

    expect(await confirmarSegundoFator({ codigo: '654321', confiarNoAparelho: false, errosAnteriores: 3 })).toEqual({
      ok: false,
      erro: { codigo: 'codigo_errado', errosSeguidos: 4 },
    });
    expect(autenticador.estadoAtual().tipo).toBe('ativa');
  });

  it('o 5º código errado seguido encerra a sessão e pede novo login', async () => {
    const { confirmarSegundoFator, autenticador } = montarCenario({ autenticadorConfirmado: true });

    expect(await confirmarSegundoFator({ codigo: '654321', confiarNoAparelho: false, errosAnteriores: 4 })).toEqual({
      ok: false,
      erro: { codigo: 'novo_login' },
    });
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'sem_sessao' });
  });

  it('sem sinal ao confirmar, avisa sem contar como erro', async () => {
    const { autenticador, fator, confianca } = montarCenario({ autenticadorConfirmado: true });
    const confirmar = criarConfirmarSegundoFator({
      autenticador,
      segundoFator: {
        ...fator,
        confirmarCodigo: () => Promise.resolve({ ok: false, erro: { codigo: 'sem_conexao' } }),
      },
      confianca,
      relogio: criarRelogioEmMemoria(AGORA),
    });

    expect(await confirmar({ codigo: '654321', confiarNoAparelho: false, errosAnteriores: 4 })).toEqual({
      ok: false,
      erro: { codigo: 'sem_conexao' },
    });
    expect(autenticador.estadoAtual().tipo).toBe('ativa');
  });

  it('se a sessão acabou antes de confirmar, pede novo login', async () => {
    const { confirmarSegundoFator, autenticador } = montarCenario({ autenticadorConfirmado: true });
    await autenticador.sair();

    expect(
      await confirmarSegundoFator({
        codigo: CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
        confiarNoAparelho: false,
        errosAnteriores: 0,
      }),
    ).toEqual({ ok: false, erro: { codigo: 'novo_login' } });
  });

  it('sem autenticador ligado na conta, não há código para conferir', async () => {
    const { confirmarSegundoFator } = montarCenario({ autenticadorConfirmado: false });

    expect(
      await confirmarSegundoFator({
        codigo: CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
        confiarNoAparelho: false,
        errosAnteriores: 0,
      }),
    ).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });

  it('sem sinal para ler o segundo fator, devolve a falha', async () => {
    const { confirmarSegundoFator } = montarCenario({
      autenticadorConfirmado: true,
      falhaAoLer: { codigo: 'sem_conexao' },
    });

    expect(
      await confirmarSegundoFator({
        codigo: CODIGO_DO_AUTENTICADOR_EM_MEMORIA,
        confiarNoAparelho: false,
        errosAnteriores: 0,
      }),
    ).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

describe('D-740 · T-004 · usar um código de reserva quando o celular não está à mão', () => {
  it('código de reserva certo desliga o autenticador perdido para configurar um novo', async () => {
    const { usarCodigoDeReserva, fator } = montarCenario({
      autenticadorConfirmado: true,
      codigosDeReserva: CODIGOS_DE_RESERVA_EM_MEMORIA,
    });

    expect(await usarCodigoDeReserva({ codigo: 'k7m2p 9x4qr', errosAnteriores: 0 })).toEqual({ ok: true, valor: null });
    expect(fator.autenticadorConfirmado()).toBe(false);
    expect(fator.codigosDeReservaUsados()).toEqual(['K7M2P9X4QR']);
  });

  it('código de reserva já usado não serve de novo e conta como erro', async () => {
    const { usarCodigoDeReserva } = montarCenario({
      autenticadorConfirmado: true,
      codigosDeReserva: CODIGOS_DE_RESERVA_EM_MEMORIA,
    });
    await usarCodigoDeReserva({ codigo: 'K7M2P-9X4QR', errosAnteriores: 0 });

    expect(await usarCodigoDeReserva({ codigo: 'K7M2P-9X4QR', errosAnteriores: 0 })).toEqual({
      ok: false,
      erro: { codigo: 'codigo_errado', errosSeguidos: 1 },
    });
  });

  it('código de reserva com formato errado é recusado sem gastar tentativa', async () => {
    const { usarCodigoDeReserva } = montarCenario({ autenticadorConfirmado: true });

    expect(await usarCodigoDeReserva({ codigo: '123456', errosAnteriores: 4 })).toEqual({
      ok: false,
      erro: { codigo: 'codigo_incompleto' },
    });
  });

  it('o 5º erro seguido, somando códigos do app e de reserva, pede novo login', async () => {
    const { usarCodigoDeReserva, autenticador } = montarCenario({ autenticadorConfirmado: true });

    expect(await usarCodigoDeReserva({ codigo: 'AAAAA-BBBBB', errosAnteriores: 4 })).toEqual({
      ok: false,
      erro: { codigo: 'novo_login' },
    });
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'sem_sessao' });
  });
});
