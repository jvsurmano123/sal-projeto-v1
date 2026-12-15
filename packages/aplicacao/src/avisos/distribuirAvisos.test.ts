import { describe, expect, it } from 'vitest';
import { falha, sucesso, type CanalDoAviso } from '@central/dominio';
import type { EnvioDePush, ErroDeEnviarPush, PedidoDePush } from '../push/enviarPush.ts';
import type { EnvioDeEmail, ErroDeEnviarEmail, PedidoDeEmail } from '../email/casos-de-uso/enviarEmail.ts';
import { criarDistribuirAvisos, criarResumirAvisos } from './distribuirAvisos.ts';
import type { AvisoPendente, RepositorioDosAvisos, SituacaoDaEntrega } from './portas.ts';
import type { Resultado } from '@central/dominio';

function aviso(mudancas: Partial<AvisoPendente> = {}): AvisoPendente {
  return {
    id: 'a1',
    usuarioId: 'u1',
    tipo: 'alerta',
    assunto: 'alerta',
    ocorrencia: '1',
    titulo: 'Mortalidade acima do normal',
    texto: '6 mortes em 10 dias',
    canais: { alerta: ['central', 'push'] },
    email: 'pessoa@fazenda.com.br',
    fazendaId: 'f1',
    tipoDaPessoa: 'maxima',
    reservaPorEmail: false,
    entregues: [],
    ...mudancas,
  };
}

function cenario(
  avisos: ReadonlyArray<AvisoPendente>,
  push: Resultado<EnvioDePush, ErroDeEnviarPush> = sucesso({ situacao: 'enviado', aparelhos: 1 }),
  email: Resultado<EnvioDeEmail, ErroDeEnviarEmail> = sucesso({ situacao: 'enviado' }),
) {
  const entregas = new Map<string, SituacaoDaEntrega>();
  const emails: PedidoDeEmail[] = [];
  const pushes: PedidoDePush[] = [];
  const reservas: string[] = [];
  const repositorio: RepositorioDosAvisos = {
    lerPendentes: () => Promise.resolve(sucesso(avisos)),
    lerParaResumo: () => Promise.resolve(sucesso(avisos)),
    emailLigado: () => Promise.resolve(sucesso(true)),
    marcarEntrega: (avisoId, canal: CanalDoAviso, situacao) => {
      entregas.set(`${avisoId}|${canal}`, situacao);
      return Promise.resolve(sucesso(null));
    },
    marcarPushSemInscricao: (avisoId) => {
      entregas.set(`${avisoId}|push`, 'descartado');
      reservas.push(avisoId);
      return Promise.resolve(sucesso(null));
    },
  };
  const dependencias = {
    avisos: repositorio,
    enviarEmail: (pedido: PedidoDeEmail) => {
      emails.push(pedido);
      return Promise.resolve(email);
    },
    enviarPush: (pedido: PedidoDePush) => {
      pushes.push(pedido);
      return Promise.resolve(push);
    },
  };
  return { entregas, emails, pushes, reservas, distribuir: criarDistribuirAvisos(dependencias), dependencias };
}

describe('D5 · D-1036 · push no distribuidor de avisos', () => {
  it('inscrição ativa: vai só o push, com título, texto e destino do assunto', async () => {
    const { entregas, emails, pushes, distribuir } = cenario([aviso()]);

    const resultado = await distribuir();

    expect(resultado).toEqual({
      ok: true,
      valor: { avisos: 1, emails: 0, pushes: 1, semCota: 0, descartados: 1, falhas: 0 },
    });
    expect(pushes).toEqual([
      {
        usuarioId: 'u1',
        mensagem: {
          titulo: 'Mortalidade acima do normal',
          texto: '6 mortes em 10 dias',
          destino: '/alertas',
          etiqueta: 'aviso:alerta',
        },
      },
    ]);
    expect(emails).toHaveLength(0);
    expect(entregas.get('a1|push')).toBe('entregue');
    expect(entregas.get('a1|email')).toBe('descartado');
    expect(entregas.get('a1|central')).toBe('entregue');
  });

  it('inscrição ativa e e-mail marcado: vão os dois', async () => {
    const { entregas, emails, pushes, distribuir } = cenario([
      aviso({ canais: { alerta: ['central', 'push', 'email'] } }),
    ]);

    await distribuir();

    expect(pushes).toHaveLength(1);
    expect(emails).toHaveLength(1);
    expect(entregas.get('a1|email')).toBe('entregue');
  });

  it('push marcado sem inscrição ativa: o e-mail vai como reserva mesmo sem estar marcado', async () => {
    const { entregas, emails, distribuir } = cenario([aviso()], sucesso({ situacao: 'sem_inscricao' }));

    const resultado = await distribuir();

    expect(resultado.ok && resultado.valor.emails).toBe(1);
    expect(emails[0]?.para).toBe('pessoa@fazenda.com.br');
    expect(emails[0]?.texto).toMatch(/Mortalidade acima do normal/);
    expect(entregas.get('a1|push')).toBe('descartado');
    expect(entregas.get('a1|email')).toBe('entregue');
  });

  it('a reserva fica guardada e, se o e-mail falhar, a próxima rodada tenta de novo', async () => {
    const primeira = cenario([aviso()], sucesso({ situacao: 'sem_inscricao' }), falha({ codigo: 'sem_conexao' }));
    await primeira.distribuir();
    expect(primeira.reservas).toEqual(['a1']);
    expect(primeira.entregas.get('a1|email')).toBe('falhou');

    const segunda = cenario([aviso({ entregues: ['central', 'push'], reservaPorEmail: true })]);
    await segunda.distribuir();
    expect(segunda.pushes).toHaveLength(0);
    expect(segunda.emails).toHaveLength(1);
    expect(segunda.entregas.get('a1|email')).toBe('entregue');
  });

  it('push desligado no servidor também usa o e-mail como reserva', async () => {
    const { emails, distribuir } = cenario([aviso()], falha({ codigo: 'servico_desligado' }));

    await distribuir();

    expect(emails).toHaveLength(1);
  });

  it('tipo de aviso desligado: não recebe push nem e-mail', async () => {
    const { entregas, emails, pushes, distribuir } = cenario([aviso({ canais: { alerta: [] } })]);

    await distribuir();

    expect(pushes).toHaveLength(0);
    expect(emails).toHaveLength(0);
    expect(entregas.get('a1|push')).toBe('descartado');
    expect(entregas.get('a1|email')).toBe('descartado');
  });

  it('sem push marcado o e-mail segue só pela preferência', async () => {
    const { emails, pushes, distribuir } = cenario([aviso({ canais: { alerta: ['central'] } })]);

    await distribuir();

    expect(pushes).toHaveLength(0);
    expect(emails).toHaveLength(0);
  });

  it('sem cota de push marca sem cota e não usa a reserva', async () => {
    const { entregas, emails, distribuir } = cenario([aviso()], falha({ codigo: 'sem_cota' }));

    const resultado = await distribuir();

    expect(resultado.ok && resultado.valor.semCota).toBe(1);
    expect(entregas.get('a1|push')).toBe('sem_cota');
    expect(emails).toHaveLength(0);
  });

  it('falha no envio do push marca falhou para tentar de novo', async () => {
    const { entregas, distribuir } = cenario([aviso()], falha({ codigo: 'falha_no_envio' }));

    const resultado = await distribuir();

    expect(resultado.ok && resultado.valor.falhas).toBe(1);
    expect(entregas.get('a1|push')).toBe('falhou');
  });

  it('o push já entregue não sai de novo', async () => {
    const { pushes, distribuir } = cenario([aviso({ entregues: ['central', 'push'] })]);

    await distribuir();

    expect(pushes).toHaveLength(0);
  });

  it('vários avisos do mesmo assunto viram um push só com os títulos', async () => {
    const { pushes, distribuir } = cenario([
      aviso(),
      aviso({ id: 'a2', titulo: 'Estoque furando', texto: 'Sal acaba em 3 dias' }),
    ]);

    await distribuir();

    expect(pushes).toHaveLength(1);
    expect(pushes[0]?.mensagem.titulo).toBe('Central Máxima · alerta');
    expect(pushes[0]?.mensagem.texto).toBe('Mortalidade acima do normal\nEstoque furando');
  });

  it('reserva sem e-mail utilizável fica só no sino', async () => {
    const { emails, entregas, distribuir } = cenario([aviso({ email: null })], sucesso({ situacao: 'sem_inscricao' }));

    await distribuir();

    expect(emails).toHaveLength(0);
    expect(entregas.get('a1|email')).toBe('descartado');
  });

  it('o resumo diário não manda push', async () => {
    const { pushes, dependencias } = cenario([aviso({ canais: { alerta: ['email'] } })]);

    const resultado = await criarResumirAvisos(dependencias)();

    expect(resultado.ok && resultado.valor.pushes).toBe(0);
    expect(pushes).toHaveLength(0);
  });
});
