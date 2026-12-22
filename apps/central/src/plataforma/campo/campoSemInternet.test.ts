import 'fake-indexeddb/auto';
import { type ServidorDoCampo } from '@central/aplicacao';
import { AGORA_NO_CAMPO } from '@central/aplicacao/testes';
import { falha, paraInstante, sucesso } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarGuardaDoPerfilDexie } from './guardaDoPerfilDexie.ts';

import {
  usuario,
  distribuicao,
  criarServidor,
  montar,
  sacosNaFoto,
  fecharAparelhos,
  correcaoDe,
} from './aparelhoDeTeste.ts';

afterEach(() => {
  vi.restoreAllMocks();
  fecharAparelhos();
});

describe('SAA-263 · placar 1 · um item parado não segura os outros nem os dados novos', () => {
  it('recusado e de outra pessoa: os outros sobem, o pacote novo chega e o motivo fica guardado', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const [recusado, deOutra, bom] = [await aparelho.lancar(), await aparelho.lancar(), await aparelho.lancar()];
    aparelho.rede.respostas.set(recusado, {
      situacao: 'recusado',
      erro: { codigo: 'saldo_insuficiente', campo: null },
    });
    aparelho.rede.respostas.set(deOutra, {
      situacao: 'nao_processado',
      erro: { codigo: 'autor_fora_do_aparelho', campo: null },
    });
    const antes = (await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '';
    expect(await aparelho.sincronizar()).toEqual(sucesso(null));
    const fila = await aparelho.cofre.lerFila(I.fazenda);
    expect(fila.map(({ situacao, erro, enviadoEm }) => [situacao, erro?.codigo, enviadoEm === null])).toEqual([
      ['recusado', 'saldo_insuficiente', true],
      ['aguardando_envio', 'autor_fora_do_aparelho', true],
      ['aceito', undefined, false],
    ]);
    expect(aparelho.rede.lancamentos.gravados().map(({ lancamento }) => lancamento.id)).toEqual([bom]);
    expect(((await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '') > antes).toBe(true);
  });

  it('um lote que falha no servidor não segura o lote seguinte nem o pacote novo, e a falha aparece', async () => {
    const rede = criarServidor(
      pacoteDoCampoDeTeste({
        versoes: {},
        suplementos: pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 500 })),
      }),
    );
    const aparelho = montar(rede);
    await aparelho.sincronizar();
    for (let vez = 0; vez < 30; vez += 1) await aparelho.lancar();
    const antes = (await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '';
    let chamadas = 0;
    const resultado = await aparelho.sincronizar({
      ...rede.servidor,
      registrar: (fazendaId, enviados) => {
        chamadas += 1;
        return chamadas === 1
          ? Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }))
          : rede.servidor.registrar(fazendaId, enviados);
      },
    });
    expect(resultado).toEqual(sucesso(null));
    expect(rede.lancamentos.gravados()).toHaveLength(30);
    expect(((await aparelho.cofre.lerPacote(I.fazenda))?.geradoEm ?? '') > antes).toBe(true);
  });

  function comDefeitoEm(rede: ReturnType<typeof criarServidor>, defeituosos: ReadonlyArray<string>) {
    const registrar = vi.fn<ServidorDoCampo['registrar']>((fazendaId, enviados) =>
      enviados.some(({ id }) => defeituosos.includes(id))
        ? Promise.resolve(falha({ codigo: 'falha_no_servidor' }))
        : rede.servidor.registrar(fazendaId, enviados),
    );
    return { ...rede.servidor, registrar };
  }

  it('um lançamento que derruba o lote é separado, e a correção que depende dele espera na ordem', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const [antes, defeituoso, depois] = [await aparelho.lancar(), await aparelho.lancar(), await aparelho.lancar()];
    const correcao = await aparelho.lancar(correcaoDe(defeituoso));
    const servidor = comDefeitoEm(aparelho.rede, [defeituoso]);
    expect(await aparelho.sincronizar(servidor)).toEqual(falha({ codigo: 'falha_no_servidor' }));
    const situacoes = new Map(
      (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento, situacao }) => [lancamento.id, situacao]),
    );
    expect([antes, defeituoso, depois, correcao].map((id) => situacoes.get(id))).toEqual([
      'aceito',
      'aguardando_envio',
      'aceito',
      'aguardando_envio',
    ]);
    expect(await aparelho.sincronizar()).toEqual(sucesso(null));
    expect(new Set(await aparelho.situacoes())).toEqual(new Set(['aceito']));
  });

  it('com vários defeituosos no começo da fila, todos os bons sobem', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const ids: string[] = [];
    for (let vez = 0; vez < 10; vez += 1) ids.push(await aparelho.lancar());
    const defeituosos = ids.filter((_, posicao) => posicao < 3 || posicao === 5);
    await aparelho.sincronizar(comDefeitoEm(aparelho.rede, defeituosos));
    expect(
      aparelho.rede.lancamentos
        .gravados()
        .map(({ lancamento }) => lancamento.id)
        .toSorted(),
    ).toEqual(ids.filter((id) => !defeituosos.includes(id)).toSorted());
  });

  it('com o servidor fora do ar, o aparelho não repete a fila inteira um por um', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    for (let vez = 0; vez < 10; vez += 1) await aparelho.lancar();
    const ids = (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento }) => lancamento.id);
    const servidor = comDefeitoEm(aparelho.rede, ids);
    await aparelho.sincronizar(servidor);
    expect(servidor.registrar.mock.calls.length).toBeLessThan(10);
    expect(new Set(await aparelho.situacoes())).toEqual(new Set(['aguardando_envio']));
  });
});

describe('SAA-263 · placar 7 · aceito não soma duas vezes nem some', () => {
  it('duas sincronizações ao mesmo tempo: o pacote atrasado não desfaz o mais novo', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const antigo = aparelho.rede.pacoteDeAgora();
    let soltar: () => void = () => undefined;
    const preso = new Promise<void>((resolver) => {
      soltar = resolver;
    });
    const lenta = aparelho.sincronizar({
      ...aparelho.rede.servidor,
      lerPacote: async () => {
        await preso;
        return sucesso(antigo);
      },
    });
    await new Promise((resolver) => setTimeout(resolver, 20));
    await aparelho.lancar();
    await aparelho.sincronizar();
    expect(await sacosNaFoto(aparelho)).toBe(11);
    soltar();
    await lenta;
    expect(await sacosNaFoto(aparelho)).toBe(11);
    expect(await aparelho.situacoes()).toEqual(['aceito']);
  });

  it('aceito enquanto o pacote baixava, com o relógio do aparelho atrasado: continua na tela', async () => {
    const atrasado = paraInstante(AGORA_NO_CAMPO - 5 * 3_600_000);
    const aparelho = montar(criarServidor(), atrasado);
    await aparelho.sincronizar();
    const semOLancamento = aparelho.rede.pacoteDeAgora();
    const outra = aparelho.sincronizar({
      ...aparelho.rede.servidor,
      lerPacote: async () => {
        await aparelho.lancar();
        await aparelho.cofre.marcarEnviados(
          I.fazenda,
          (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento }) => ({
            id: lancamento.id,
            situacao: 'aceito' as const,
            erro: null,
          })),
          new Date(atrasado).toISOString(),
        );
        return sucesso(semOLancamento);
      },
    });
    await outra;
    expect(await sacosNaFoto(aparelho)).toBe(11);
  });

  it('aprovado depois de 62 dias: o aparelho pergunta ao servidor e não fica preso nem soma', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    await aparelho.banco.fila
      .where('id')
      .equals(id)
      .modify((linha) => {
        Object.assign(linha.lancamento, { diaFato: '2026-09-01', registradoEm: '2026-09-01T12:00:00.000Z' });
        Object.assign(linha, { hoje: '2026-09-01' });
      });
    await aparelho.cofre.marcar([{ id, situacao: 'aguardando_aprovacao', erro: null, enviadoEm: null }]);
    const lerSituacoes = vi.fn(() => Promise.resolve(sucesso([{ id, situacao: 'aceito' as const }])));
    await aparelho.sincronizar({ ...aparelho.rede.servidor, lerSituacoes });
    expect(lerSituacoes).toHaveBeenCalledWith(I.fazenda, [id]);
    expect(await aparelho.situacoes()).toEqual(['aceito']);
    expect(await sacosNaFoto(aparelho)).toBe(12);
  });

  it('correção aprovada que o pacote já juntou ao original deixa de esperar aprovação', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const original = await aparelho.lancar();
    await aparelho.sincronizar();
    const correcao = await aparelho.lancar(correcaoDe(original));
    await aparelho.sincronizar();
    await aparelho.cofre.marcar([{ id: correcao, situacao: 'aguardando_aprovacao', erro: null, enviadoEm: null }]);
    await aparelho.sincronizar();
    expect(new Set(await aparelho.situacoes())).toEqual(new Set(['aceito']));
    expect(await sacosNaFoto(aparelho)).toBe(10);
  });

  it('resposta atrasada de "não processado" não desfaz o aceito', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const agora = new Date(AGORA_NO_CAMPO).toISOString();
    await aparelho.cofre.marcarEnviados(I.fazenda, [{ id, situacao: 'aceito', erro: null }], agora);
    await aparelho.cofre.marcarEnviados(I.fazenda, [{ id, situacao: 'nao_processado', erro: null }], agora);
    expect(await aparelho.situacoes()).toEqual(['aceito']);
  });
});

describe('SAA-263 · placar 8 · limpeza da fila no aparelho', () => {
  it('tira o aceito antigo, deixa o que tem foto pendente e o que não foi confirmado', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const [antigo, comFoto, parado] = [await aparelho.lancar(), await aparelho.lancar(), await aparelho.lancar()];
    await aparelho.fotografar(comFoto);
    for (const item of await aparelho.cofre.lerFila(I.fazenda)) {
      await aparelho.banco.fila.update(item.lancamento.id, {
        lancamento: { ...item.lancamento, diaFato: '2026-09-01' },
        ...(item.lancamento.id === parado
          ? {}
          : { situacao: 'aceito' as const, enviadoEm: '2026-09-01T12:00:00.000Z' }),
      });
    }
    aparelho.rede.respostas.set(parado, { situacao: 'nao_processado', erro: null });
    await aparelho.sincronizar();
    const ids = (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento }) => lancamento.id);
    expect(ids).toEqual([comFoto, parado]);
    expect(ids).not.toContain(antigo);
  });
});

describe('SAA-263 · placar 9 · mesmo cocho duas vezes no dia', () => {
  it('com um lançamento guardado fora dos números, não grava outro no mesmo cocho', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar(distribuicao(10));
    await aparelho.cofre.guardarPacote({
      ...aparelho.rede.pacoteDeAgora(),
      suplementos: pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 2 })),
    });
    expect((await aparelho.ler()).naoRefletidos.map((item) => item.id)).toEqual([id]);
    expect(await aparelho.tentarLancar(distribuicao(1))).toEqual(falha({ codigo: 'cocho_ja_lancado_no_aparelho' }));
    expect(await aparelho.cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('aceito pelo servidor antes de o pacote novo chegar, o cocho continua marcado e não grava outro', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar(distribuicao(10));
    await aparelho.cofre.guardarPacote({
      ...aparelho.rede.pacoteDeAgora(),
      suplementos: pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 2 })),
    });
    const semPacoteNovo = { lerPacote: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })) };
    const registrar: ServidorDoCampo['registrar'] = (_, enviados) =>
      Promise.resolve(sucesso(enviados.map((enviado) => ({ id: enviado.id, situacao: 'aceito', erro: null }))));
    await aparelho.sincronizar({ ...aparelho.rede.servidor, ...semPacoteNovo, registrar });
    expect(await aparelho.situacoes()).toEqual(['aceito']);
    expect((await aparelho.ler()).naoRefletidos.map((item) => item.id)).toEqual([id]);
    expect(await aparelho.tentarLancar(distribuicao(1))).toEqual(falha({ codigo: 'cocho_ja_lancado_no_aparelho' }));
    expect(await aparelho.cofre.lerFila(I.fazenda)).toHaveLength(1);
  });
});

const LANCAMENTO_ANTIGO = '01900000-0000-7000-8000-00000000a001';
const FOTO_ANTIGA = '01900000-0000-7000-8000-00000000f001';
const LINHA_DA_FILA_ANTIGA = {
  id: LANCAMENTO_ANTIGO,
  fazendaId: I.fazenda,
  ordem: 1,
  autorId: usuario.id,
  hoje: HOJE_NO_CAMPO,
  decisao: 'pode',
  situacao: 'aguardando_envio',
  erro: { codigo: 'falha_no_servidor', campo: null },
  lancamento: {
    id: LANCAMENTO_ANTIGO,
    fazendaId: I.fazenda,
    diaFato: HOJE_NO_CAMPO,
    registradoEm: new Date(AGORA_NO_CAMPO).toISOString(),
    versoesConhecidas: {},
    regraVersao: '2',
    payloadVersao: 3,
    ...distribuicao(),
  },
};
const LINHA_DA_FOTO_ANTIGA = {
  id: FOTO_ANTIGA,
  fazendaId: I.fazenda,
  eventoId: LANCAMENTO_ANTIGO,
  jpegBase64: '/9j/4AAQ',
  tiradaEm: new Date(AGORA_NO_CAMPO).toISOString(),
  latitude: null,
  longitude: null,
  precisaoM: null,
  situacao: 'falhou',
  erro: { codigo: 'falha_no_servidor', campo: null },
};
const LINHA_DO_PERFIL_ANTIGO = {
  usuarioId: usuario.id,
  email: 'capataz@exemplo.test',
  usuario,
  fazendas: [{ id: I.fazenda, nome: 'Fazenda de teste' }],
  guardadoEm: new Date(AGORA_NO_CAMPO).toISOString(),
};

describe('SAA-263 · o que já está guardado sobrevive à atualização do aplicativo', () => {
  it('fila, foto e perfil gravados pela versão anterior continuam e sobem', async () => {
    const aparelho = montar();
    aparelho.banco.close();
    const anterior = new Dexie(aparelho.banco.name);
    anterior.version(1).stores({
      pacotes: 'fazendaId',
      fila: 'id, fazendaId, ordem, [fazendaId+ordem]',
      perfis: 'usuarioId',
      audios: 'id, fazendaId',
    });
    anterior.version(2).stores({ fotos: 'id, fazendaId, eventoId, [fazendaId+eventoId]' });
    await anterior.table('fila').add(LINHA_DA_FILA_ANTIGA);
    await anterior.table('fotos').add(LINHA_DA_FOTO_ANTIGA);
    await anterior.table('perfis').add(LINHA_DO_PERFIL_ANTIGO);
    anterior.close();
    await aparelho.banco.open();
    expect(await criarGuardaDoPerfilDexie(aparelho.banco).lerUltimo()).toEqual(LINHA_DO_PERFIL_ANTIGO);
    await aparelho.sincronizar();
    expect(
      (await aparelho.cofre.lerFila(I.fazenda)).map(({ lancamento, situacao }) => [lancamento.id, situacao]),
    ).toEqual([[LANCAMENTO_ANTIGO, 'aceito']]);
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
    expect(aparelho.fotos.recebidas().map(({ id }) => id)).toEqual([FOTO_ANTIGA]);
  });
});
