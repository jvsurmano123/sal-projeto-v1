import { describe, expect, it } from 'vitest';
import { DOMINIO_INTERNO } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { criarEnviadorDeEmailEmMemoria } from '../../testes/enviadorDeEmailEmMemoria.ts';
import { criarMedidorDeUsoEmMemoria, type ServicoEmMemoria } from '../../testes/medidorEmMemoria.ts';
import { criarEnviarEmail } from './enviarEmail.ts';

const SERVICO_DE_EMAIL: ServicoEmMemoria = {
  servico: 'email',
  ligado: true,
  tipoDeLimite: 'quantidade_por_dia',
  limite: 200,
  limitePorPessoa: null,
  somenteNoCliente: false,
};

const RELOGIO = criarRelogioEmMemoria(instanteDeTeste('2026-12-09T12:00:00Z'));

function cenario(servico: ServicoEmMemoria = SERVICO_DE_EMAIL) {
  const medidor = criarMedidorDeUsoEmMemoria({ servicos: [servico], relogio: RELOGIO });
  const enviador = criarEnviadorDeEmailEmMemoria();
  const enviarEmail = criarEnviarEmail({ medidor, enviador });
  return { medidor, enviador, enviarEmail };
}

const CONVITE = {
  tipo: 'convite' as const,
  para: 'convidado@fazenda.teste',
  assunto: 'Convite',
  texto: 'Aceite o convite',
};

describe('D-1000 · envio de e-mail com a cota do medidor', () => {
  it('o convite sai pelo adaptador e confirma 1 no medidor', async () => {
    const { medidor, enviador, enviarEmail } = cenario();

    const resultado = await enviarEmail(CONVITE);

    expect(resultado).toEqual({ ok: true, valor: { situacao: 'enviado' } });
    expect(enviador.enviados).toEqual([{ para: CONVITE.para, assunto: CONVITE.assunto, texto: CONVITE.texto }]);
    expect(medidor.consumos).toEqual([expect.objectContaining({ servico: 'email', quantidade: 1, confirmado: true })]);
  });

  it('o aviso também sai e consome a cota', async () => {
    const { medidor, enviarEmail } = cenario();

    const resultado = await enviarEmail({ ...CONVITE, tipo: 'aviso', para: 'pessoa@fazenda.teste' });

    expect(resultado.ok).toBe(true);
    expect(medidor.consumos).toHaveLength(1);
  });

  it('perto do limite, o resumo é descartado e o convite ainda passa', async () => {
    const { medidor, enviador, enviarEmail } = cenario();
    await medidor.reservar({ servico: 'email', quantidadeOuCusto: 190 });

    const resumo = await enviarEmail({ ...CONVITE, tipo: 'resumo', para: 'diretoria@maxima.teste' });
    const convite = await enviarEmail(CONVITE);

    expect(resumo).toEqual({ ok: true, valor: { situacao: 'descartado', motivo: 'sem_cota' } });
    expect(convite).toEqual({ ok: true, valor: { situacao: 'enviado' } });
    expect(enviador.enviados.map((mensagem) => mensagem.para)).toEqual([CONVITE.para]);
  });

  it('no limite do dia, o convite é recusado com sem_cota', async () => {
    const { medidor, enviador, enviarEmail } = cenario();
    await medidor.reservar({ servico: 'email', quantidadeOuCusto: 200 });

    const resultado = await enviarEmail(CONVITE);

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'sem_cota' } });
    expect(enviador.enviados).toHaveLength(0);
  });

  it('com o serviço desligado, o convite é recusado com o motivo próprio', async () => {
    const { enviarEmail } = cenario({ ...SERVICO_DE_EMAIL, ligado: false });

    expect(await enviarEmail(CONVITE)).toEqual({ ok: false, erro: { codigo: 'servico_desligado' } });
  });

  it('o domínio interno das pessoas sem e-mail é recusado e devolve a cota', async () => {
    const { medidor, enviador, enviarEmail } = cenario();

    const resultado = await enviarEmail({ ...CONVITE, para: `pessoa@${DOMINIO_INTERNO}` });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'destinatario_interno' } });
    expect(enviador.enviados).toHaveLength(0);
    expect(medidor.consumos).toEqual([expect.objectContaining({ quantidade: 0, confirmado: true })]);
  });

  it('quando o fornecedor falha, o erro sobe e a reserva é desfeita', async () => {
    const medidor = criarMedidorDeUsoEmMemoria({ servicos: [SERVICO_DE_EMAIL], relogio: RELOGIO });
    const enviador = criarEnviadorDeEmailEmMemoria({ falha: { codigo: 'tempo_esgotado' } });
    const enviarEmail = criarEnviarEmail({ medidor, enviador });

    const resultado = await enviarEmail(CONVITE);

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'tempo_esgotado' } });
    expect(medidor.consumos).toEqual([expect.objectContaining({ quantidade: 0, confirmado: true })]);
  });
});
