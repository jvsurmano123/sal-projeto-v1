import 'fake-indexeddb/auto';
import type { ServidorDoCampo } from '@central/aplicacao';
import { AGORA_NO_CAMPO } from '@central/aplicacao/testes';
import { paraInstante, sucesso } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { correcaoDe, criarServidor, distribuicao, fecharAparelhos, montar, type Aparelho } from './aparelhoDeTeste.ts';

afterEach(fecharAparelhos);

const RECUSA = { situacao: 'recusado', erro: { codigo: 'saldo_insuficiente', campo: null } } as const;
const ESPERA = { situacao: 'nao_processado', erro: { codigo: 'falha_no_servidor', campo: null } } as const;
const POR_ENVIO = 40;
const OITO_DIAS_EM_MS = 691_200_000;

async function comRecusadoECorrecao() {
  const aparelho = montar();
  await aparelho.sincronizar();
  const recusado = await aparelho.lancar();
  const correcao = await aparelho.lancar(correcaoDe(recusado));
  aparelho.rede.respostas.set(recusado, RECUSA);
  aparelho.rede.respostas.set(correcao, ESPERA);
  await aparelho.sincronizar();
  aparelho.rede.respostas.clear();
  return { aparelho, recusado, correcao };
}

async function lerItem({ cofre }: Aparelho, id: string) {
  return (await cofre.lerFila(I.fazenda)).find(({ lancamento }) => lancamento.id === id);
}

function comEspia({ rede }: Aparelho) {
  const registrar = vi.fn<ServidorDoCampo['registrar']>(rede.servidor.registrar);
  const enviados = () => registrar.mock.calls.flatMap(([, lancamentos]) => lancamentos.map(({ id }) => id));
  return { servidor: { ...rede.servidor, registrar }, enviados };
}

describe('SAA-263 · a correção de um lançamento recusado espera no aparelho', () => {
  it('não sobe enquanto o recusado espera a pessoa, e os outros lançamentos sobem', async () => {
    const { aparelho, correcao } = await comRecusadoECorrecao();
    const outro = await aparelho.lancar(distribuicao(1));
    const { servidor, enviados } = comEspia(aparelho);
    expect(await aparelho.sincronizar(servidor)).toEqual(sucesso(null));
    expect(enviados()).toEqual([outro]);
    expect((await lerItem(aparelho, correcao))?.situacao).toBe('aguardando_envio');
  });

  it('recusado num lote, a correção do lote seguinte também espera', async () => {
    const suplementos = pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 500 }));
    const aparelho = montar(criarServidor(pacoteDoCampoDeTeste({ versoes: {}, suplementos })));
    await aparelho.sincronizar();
    const recusado = await aparelho.lancar();
    aparelho.rede.respostas.set(recusado, RECUSA);
    for (let vez = 0; vez < POR_ENVIO - 1; vez += 1) await aparelho.lancar();
    const correcao = await aparelho.lancar(correcaoDe(recusado));
    const { servidor, enviados } = comEspia(aparelho);
    await aparelho.sincronizar(servidor);
    expect(enviados()).toHaveLength(POR_ENVIO);
    expect(enviados()).not.toContain(correcao);
  });

  it('corrigido com o mesmo id, os dois sobem e são aceitos', async () => {
    const { aparelho, recusado, correcao } = await comRecusadoECorrecao();
    expect(await aparelho.corrigir(recusado, distribuicao(1))).toEqual(sucesso(null));
    await aparelho.sincronizar();
    expect((await lerItem(aparelho, recusado))?.situacao).toBe('aceito');
    expect((await lerItem(aparelho, correcao))?.situacao).toBe('aceito');
  });

  it('rejeitado e corrigido com id novo, a correção segue o id novo e sobe depois dele', async () => {
    const { aparelho, recusado, correcao } = await comRecusadoECorrecao();
    await aparelho.cofre.marcar([{ id: recusado, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    expect(await aparelho.corrigir(recusado, distribuicao(1))).toEqual(sucesso(null));
    const fila = await aparelho.cofre.lerFila(I.fazenda);
    const novo = fila[0]?.lancamento.id ?? '';
    expect(fila.map(({ lancamento }) => lancamento.id)).toEqual([novo, correcao]);
    expect(novo).not.toBe(recusado);
    expect(fila[1]?.lancamento.payload).toMatchObject({ corrigeLancamentoId: novo });
  });
});

describe('SAA-263 · a espera da correção tem fim', () => {
  it('descartado o recusado, a correção fica visível para a pessoa e só sobe se ela mandar', async () => {
    const { aparelho, recusado, correcao } = await comRecusadoECorrecao();
    await aparelho.descartar(recusado);
    const item = await lerItem(aparelho, correcao);
    expect(item).toMatchObject({ situacao: 'recusado', erro: { codigo: 'lancamento_anterior_nao_encontrado' } });
    expect(item?.lancamento.payload).toMatchObject({ sacos: 2 });
    const { servidor, enviados } = comEspia(aparelho);
    await aparelho.sincronizar(servidor);
    expect(enviados()).toEqual([]);
    await aparelho.cofre.reabrir(correcao);
    await aparelho.sincronizar(servidor);
    expect((await lerItem(aparelho, correcao))?.situacao).toBe('aceito');
  });

  it('se ninguém resolver o recusado em sete dias, a correção sobe para o servidor decidir', async () => {
    const { aparelho, recusado, correcao } = await comRecusadoECorrecao();
    const recusadoEm = new Date(paraInstante(AGORA_NO_CAMPO - OITO_DIAS_EM_MS)).toISOString();
    await aparelho.cofre.marcar([{ id: recusado, ...RECUSA, enviadoEm: null, recusadoEm }]);
    await aparelho.sincronizar();
    expect((await lerItem(aparelho, correcao))?.situacao).toBe('em_revisao');
  });

  it('recusado agora, mesmo que lançado há muitos dias, ainda segura a correção', async () => {
    const { aparelho, recusado, correcao } = await comRecusadoECorrecao();
    const item = await lerItem(aparelho, recusado);
    if (item === undefined) throw new Error('sem item');
    const registradoEm = new Date(AGORA_NO_CAMPO - OITO_DIAS_EM_MS).toISOString();
    await aparelho.banco.fila.update(recusado, { lancamento: { ...item.lancamento, registradoEm } });
    await aparelho.sincronizar();
    expect((await lerItem(aparelho, correcao))?.situacao).toBe('aguardando_envio');
  });
});

describe('SAA-263 · o aparelho guarda a causa da revisão', () => {
  it('sincronizar de novo não apaga a causa que veio na primeira resposta', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const erro = { codigo: 'produto_pronto_insuficiente', campo: 'sacos' };
    aparelho.rede.respostas.set(id, { situacao: 'em_revisao', erro });
    await aparelho.sincronizar();
    aparelho.rede.respostas.clear();
    const agora = new Date(AGORA_NO_CAMPO).toISOString();
    await aparelho.cofre.marcarEnviados(I.fazenda, [{ id, situacao: 'em_revisao', erro: null }], agora);
    await aparelho.sincronizar();
    expect(await lerItem(aparelho, id)).toMatchObject({ situacao: 'em_revisao', erro });
  });
});
