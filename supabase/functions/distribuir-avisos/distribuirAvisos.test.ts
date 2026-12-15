import assert from 'node:assert/strict';
import {
  criarDistribuirAvisos,
  criarEnviarEmail,
  criarEnviarPush,
  type AvisoPendente,
  type RepositorioDosAvisos,
  type SituacaoDaEntrega,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';

type Estado = {
  readonly avisos: ReadonlyArray<AvisoPendente>;
  emailLigado: boolean;
  falharCentral: boolean;
  readonly entregas: Map<string, SituacaoDaEntrega>;
};

function repositorio(estado: Estado): RepositorioDosAvisos {
  return {
    lerPendentes: () => Promise.resolve(sucesso(estado.avisos)),
    lerParaResumo: () => Promise.resolve(sucesso([])),
    emailLigado: () => Promise.resolve(sucesso(estado.emailLigado)),
    marcarEntrega: (avisoId, canal, situacao) => {
      if (estado.falharCentral && canal === 'central') return Promise.resolve(falha({ codigo: 'sem_conexao' }));
      estado.entregas.set(`${avisoId}|${canal}`, situacao);
      return Promise.resolve(sucesso(null));
    },
    marcarPushSemInscricao: (avisoId) => {
      estado.entregas.set(`${avisoId}|push`, 'descartado');
      return Promise.resolve(sucesso(null));
    },
  };
}

function aviso(mudancas: Partial<AvisoPendente> = {}): AvisoPendente {
  return {
    id: 'a1',
    usuarioId: 'u1',
    tipo: 'alerta',
    assunto: 'alerta',
    ocorrencia: '1',
    titulo: 'Mortalidade acima do normal',
    texto: '6 mortes em 10 dias',
    canais: { alerta: ['central', 'email'] },
    email: 'pessoa@fazenda.com.br',
    fazendaId: 'f1',
    tipoDaPessoa: 'maxima',
    reservaPorEmail: false,
    entregues: [],
    ...mudancas,
  };
}

type Chamada = { para: string; assunto: string; texto: string; tipo: string };

function enviador(
  resultado: 'enviado' | 'sem_cota' | 'descartado',
  chamadas: Chamada[],
): ReturnType<typeof criarEnviarEmail> {
  return (pedido) => {
    chamadas.push(pedido);
    if (resultado === 'enviado') return Promise.resolve(sucesso({ situacao: 'enviado' as const }));
    if (resultado === 'descartado') {
      return Promise.resolve(sucesso({ situacao: 'descartado' as const, motivo: 'sem_cota' as const }));
    }
    return Promise.resolve(falha({ codigo: 'sem_cota' as const }));
  };
}

function push(resultado: 'enviado' | 'sem_inscricao', chamadas: string[]): ReturnType<typeof criarEnviarPush> {
  return (pedido) => {
    chamadas.push(pedido.mensagem.destino);
    return Promise.resolve(
      sucesso(
        resultado === 'enviado'
          ? { situacao: 'enviado' as const, aparelhos: 1 }
          : { situacao: 'sem_inscricao' as const },
      ),
    );
  };
}

function estado(avisos: ReadonlyArray<AvisoPendente>, mudancas: Partial<Estado> = {}): Estado {
  return { avisos, emailLigado: true, falharCentral: false, entregas: new Map(), ...mudancas };
}

Deno.test('D-194 · D-195 · distribuidor de avisos', async (t) => {
  await t.step('junta os avisos do mesmo assunto numa mensagem só', async () => {
    const chamadas: Chamada[] = [];
    const e = estado([aviso(), aviso({ id: 'a2', titulo: 'Estoque furando' })]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', chamadas),
      enviarPush: push('enviado', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(chamadas.length, 1);
    assert.match(chamadas[0]?.texto ?? '', /Mortalidade acima do normal/);
    assert.match(chamadas[0]?.texto ?? '', /Estoque furando/);
    assert.equal(e.entregas.get('a1|email'), 'entregue');
    assert.equal(e.entregas.get('a2|email'), 'entregue');
    assert.equal(e.entregas.get('a1|central'), 'entregue');
  });

  await t.step('preferência desligada não manda e-mail', async () => {
    const chamadas: Chamada[] = [];
    const e = estado([aviso({ canais: { alerta: ['central'] } })]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', chamadas),
      enviarPush: push('enviado', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(chamadas.length, 0);
    assert.equal(e.entregas.get('a1|central'), 'entregue');
    assert.equal(e.entregas.get('a1|email'), 'descartado');
  });

  await t.step('a falha de um canal não segura o outro', async () => {
    const chamadas: Chamada[] = [];
    const e = estado([aviso()], { falharCentral: true });
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', chamadas),
      enviarPush: push('enviado', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(chamadas.length, 1);
    assert.equal(resultado.valor.falhas, 1);
    assert.equal(resultado.valor.emails, 1);
    assert.equal(e.entregas.get('a1|email'), 'entregue');
  });

  await t.step('o limite diário de e-mail marca sem cota e não derruba os outros canais', async () => {
    const chamadas: Chamada[] = [];
    const e = estado([aviso()]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('sem_cota', chamadas),
      enviarPush: push('enviado', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(chamadas.length, 1);
    assert.equal(resultado.valor.semCota, 1);
    assert.equal(e.entregas.get('a1|email'), 'sem_cota');
    assert.equal(e.entregas.get('a1|central'), 'entregue');
  });

  await t.step('quem não tem e-mail fica só no sino', async () => {
    const chamadas: Chamada[] = [];
    const e = estado([aviso({ email: null })]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', chamadas),
      enviarPush: push('enviado', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(chamadas.length, 0);
    assert.equal(e.entregas.get('a1|central'), 'entregue');
    assert.equal(e.entregas.get('a1|email'), 'descartado');
  });

  await t.step('o resumo descartado fica como descartado, não como entregue', async () => {
    const chamadas: Chamada[] = [];
    const e = estado([aviso()]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('descartado', chamadas),
      enviarPush: push('enviado', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(chamadas.length, 1);
    assert.equal(resultado.valor.descartados, 1);
    assert.equal(e.entregas.get('a1|email'), 'descartado');
  });
  await t.step('D-1036 · inscrição ativa: vai só o push, para a tela do assunto', async () => {
    const emails: Chamada[] = [];
    const pushes: string[] = [];
    const e = estado([aviso({ canais: { alerta: ['central', 'push'] } })]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', emails),
      enviarPush: push('enviado', pushes),
    })();
    assert.ok(resultado.ok);
    assert.deepEqual(pushes, ['/alertas']);
    assert.equal(emails.length, 0);
    assert.equal(resultado.valor.pushes, 1);
    assert.equal(e.entregas.get('a1|push'), 'entregue');
    assert.equal(e.entregas.get('a1|email'), 'descartado');
  });

  await t.step('D-1036 · push marcado sem inscrição ativa: o e-mail vai como reserva', async () => {
    const emails: Chamada[] = [];
    const e = estado([aviso({ canais: { alerta: ['central', 'push'] } })]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', emails),
      enviarPush: push('sem_inscricao', []),
    })();
    assert.ok(resultado.ok);
    assert.equal(emails.length, 1);
    assert.equal(e.entregas.get('a1|push'), 'descartado');
    assert.equal(e.entregas.get('a1|email'), 'entregue');
  });

  await t.step('D-1036 · tipo de aviso desligado: não recebe nada', async () => {
    const emails: Chamada[] = [];
    const pushes: string[] = [];
    const e = estado([aviso({ canais: { alerta: [] } })]);
    const resultado = await criarDistribuirAvisos({
      avisos: repositorio(e),
      enviarEmail: enviador('enviado', emails),
      enviarPush: push('sem_inscricao', pushes),
    })();
    assert.ok(resultado.ok);
    assert.equal(emails.length, 0);
    assert.equal(pushes.length, 0);
  });
});
