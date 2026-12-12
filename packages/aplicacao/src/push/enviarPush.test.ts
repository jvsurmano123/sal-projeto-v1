import { describe, expect, it } from 'vitest';
import { falha, sucesso, type MensagemDePush } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../testes/emMemoria.ts';
import { criarMedidorDeUsoEmMemoria, type ServicoEmMemoria } from '../testes/medidorEmMemoria.ts';
import { criarEnviarPush } from './enviarPush.ts';
import type { EnviadorDePush, ErroDeEnvioDePush, InscricaoDePush, RepositorioDasInscricoesDePush } from './portas.ts';

const SERVICO_DE_PUSH: ServicoEmMemoria = {
  servico: 'push',
  ligado: true,
  tipoDeLimite: 'quantidade_por_dia',
  limite: 2000,
  limitePorPessoa: null,
  somenteNoCliente: false,
};

const RELOGIO = criarRelogioEmMemoria(instanteDeTeste('2026-12-12T12:00:00Z'));

const MENSAGEM: MensagemDePush = { titulo: 'Mortalidade', texto: '6 mortes', destino: '/alertas', etiqueta: 'aviso:a' };

function inscricao(id: string): InscricaoDePush {
  return { id, endpoint: `https://push.teste/${id}`, chaveP256dh: 'p', chaveAuth: 'a' };
}

function cenario(opcoes: {
  readonly inscricoes: ReadonlyArray<InscricaoDePush>;
  readonly respostas?: Readonly<Record<string, ErroDeEnvioDePush>>;
  readonly servico?: ServicoEmMemoria;
}) {
  const guardadas = [...opcoes.inscricoes];
  const enviados: string[] = [];
  const medidor = criarMedidorDeUsoEmMemoria({ servicos: [opcoes.servico ?? SERVICO_DE_PUSH], relogio: RELOGIO });
  const inscricoes: RepositorioDasInscricoesDePush = {
    lerDaPessoa: () => Promise.resolve(sucesso([...guardadas])),
    apagar: (id) => {
      const posicao = guardadas.findIndex((item) => item.id === id);
      if (posicao >= 0) guardadas.splice(posicao, 1);
      return Promise.resolve(sucesso(null));
    },
  };
  const enviador: EnviadorDePush = {
    enviar: (alvo) => {
      const erro = opcoes.respostas?.[alvo.id];
      if (erro !== undefined) return Promise.resolve(falha(erro));
      enviados.push(alvo.id);
      return Promise.resolve(sucesso(null));
    },
  };
  return { guardadas, enviados, medidor, enviarPush: criarEnviarPush({ medidor, enviador, inscricoes }) };
}

describe('D5 · D-1000 · envio de push com a cota do medidor', () => {
  it('manda para cada aparelho da pessoa e confirma 1 por envio', async () => {
    const { enviados, medidor, enviarPush } = cenario({ inscricoes: [inscricao('i1'), inscricao('i2')] });

    const resultado = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });

    expect(resultado).toEqual({ ok: true, valor: { situacao: 'enviado', aparelhos: 2 } });
    expect(enviados).toEqual(['i1', 'i2']);
    expect(medidor.consumos.map((consumo) => [consumo.quantidade, consumo.confirmado])).toEqual([
      [1, true],
      [1, true],
    ]);
  });

  it('sem inscrição não chama o fornecedor nem o medidor', async () => {
    const { medidor, enviarPush } = cenario({ inscricoes: [] });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: true,
      valor: { situacao: 'sem_inscricao' },
    });
    expect(medidor.consumos).toHaveLength(0);
  });

  it('404 ou 410 apaga a inscrição e, sem outra, conta como sem inscrição', async () => {
    const { guardadas, medidor, enviarPush } = cenario({
      inscricoes: [inscricao('i1')],
      respostas: { i1: { codigo: 'inscricao_expirada' } },
    });

    const resultado = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });

    expect(resultado).toEqual({ ok: true, valor: { situacao: 'sem_inscricao' } });
    expect(guardadas).toHaveLength(0);
    expect(medidor.consumos[0]?.quantidade).toBe(0);
  });

  it('a inscrição expirada não segura o outro aparelho', async () => {
    const { guardadas, enviados, enviarPush } = cenario({
      inscricoes: [inscricao('i1'), inscricao('i2')],
      respostas: { i1: { codigo: 'inscricao_expirada' } },
    });

    const resultado = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });

    expect(resultado).toEqual({ ok: true, valor: { situacao: 'enviado', aparelhos: 1 } });
    expect(enviados).toEqual(['i2']);
    expect(guardadas.map(({ id }) => id)).toEqual(['i2']);
  });

  it('no limite do medidor não envia e devolve sem cota', async () => {
    const { enviados, enviarPush } = cenario({
      inscricoes: [inscricao('i1')],
      servico: { ...SERVICO_DE_PUSH, limite: 0 },
    });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: false,
      erro: { codigo: 'sem_cota' },
    });
    expect(enviados).toHaveLength(0);
  });

  it('o limite que chega no meio mantém o que já saiu', async () => {
    const { enviados, enviarPush } = cenario({
      inscricoes: [inscricao('i1'), inscricao('i2')],
      servico: { ...SERVICO_DE_PUSH, limite: 1 },
    });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: true,
      valor: { situacao: 'enviado', aparelhos: 1 },
    });
    expect(enviados).toEqual(['i1']);
  });

  it('serviço desligado devolve servico_desligado', async () => {
    const { enviarPush } = cenario({ inscricoes: [inscricao('i1')], servico: { ...SERVICO_DE_PUSH, ligado: false } });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: false,
      erro: { codigo: 'servico_desligado' },
    });
  });

  it('push sem chaves no servidor vira servico_desligado', async () => {
    const { enviarPush } = cenario({
      inscricoes: [inscricao('i1')],
      respostas: { i1: { codigo: 'push_nao_configurado' } },
    });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: false,
      erro: { codigo: 'servico_desligado' },
    });
  });

  it('falha do fornecedor em todos os aparelhos devolve falha_no_envio', async () => {
    const { enviarPush } = cenario({
      inscricoes: [inscricao('i1')],
      respostas: { i1: { codigo: 'falha_do_fornecedor', situacao: 500 } },
    });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_envio' },
    });
  });

  it('falha ao ler as inscrições volta como falha de conexão', async () => {
    const medidor = criarMedidorDeUsoEmMemoria({ servicos: [SERVICO_DE_PUSH], relogio: RELOGIO });
    const enviarPush = criarEnviarPush({
      medidor,
      enviador: { enviar: () => Promise.resolve(sucesso(null)) },
      inscricoes: {
        lerDaPessoa: () => Promise.resolve(falha({ codigo: 'sem_conexao' })),
        apagar: () => Promise.resolve(sucesso(null)),
      },
    });

    expect(await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM })).toEqual({
      ok: false,
      erro: { codigo: 'sem_conexao' },
    });
  });
});
