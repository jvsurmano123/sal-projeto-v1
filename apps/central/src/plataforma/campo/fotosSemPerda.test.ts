import 'fake-indexeddb/auto';
import type { CofreDeFotos, ServidorDeFotos } from '@central/aplicacao';
import { criarEnviarFotosDoCampo } from '@central/aplicacao';
import { AGORA_NO_CAMPO, criarGeradorDeIdEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes';
import { sucesso } from '@central/dominio';
import { IDS_DO_CAMPO as I } from '@central/dominio/testes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLEGA, distribuicao, fecharAparelhos, montar, usuario, type Aparelho } from './aparelhoDeTeste.ts';

afterEach(() => {
  vi.restoreAllMocks();
  fecharAparelhos();
});

const LOCAL = { latitude: -20.5, longitude: -47.2, precisaoM: 12 };

async function rejeitarECorrigir(aparelho: Aparelho, id: string): Promise<string> {
  await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
  expect(await aparelho.corrigir(id, distribuicao(2))).toEqual(sucesso(null));
  return (await aparelho.cofre.lerFila(I.fazenda))[0]?.lancamento.id ?? '';
}

async function comLancamentoCorrigido() {
  const aparelho = montar();
  await aparelho.sincronizar();
  const antigo = await aparelho.lancar();
  const novo = await rejeitarECorrigir(aparelho, antigo);
  return { aparelho, antigo, novo };
}

async function comFotoAtrasada() {
  const { aparelho, antigo, novo } = await comLancamentoCorrigido();
  const foto = await aparelho.fotografar(antigo);
  await aparelho.cofre.marcar([{ id: novo, situacao: 'aceito', erro: null, enviadoEm: null }]);
  return { aparelho, antigo, novo, foto };
}

function outraAba({ cofre, cofreFotos, fotos }: Aparelho, prefixo: string, fotosDaAba: CofreDeFotos = cofreFotos) {
  const enviar = criarEnviarFotosDoCampo({
    cofreCampo: cofre,
    cofreFotos: fotosDaAba,
    servidor: fotos.servidor,
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria(prefixo),
  });
  return () => enviar({ fazendaId: I.fazenda, usuarioId: usuario.id });
}

describe('SAA-263 · dois envios ao mesmo tempo não duplicam a foto', () => {
  it('a foto que outra aba já trocou não é adicionada de novo', async () => {
    const { aparelho, novo, foto } = await comFotoAtrasada();
    const trocada = { ...foto, eventoId: novo };
    expect(await aparelho.cofreFotos.trocar(foto.id, { ...trocada, id: 'primeira' })).toBe(true);
    expect(await aparelho.cofreFotos.trocar(foto.id, { ...trocada, id: 'segunda' })).toBe(false);
    expect((await aparelho.banco.fotos.toArray()).map(({ id }) => id)).toEqual(['primeira']);
  });

  it('descartar tira só a foto escolhida do banco do aparelho', async () => {
    const { aparelho, foto } = await comFotoAtrasada();
    await aparelho.cofreFotos.guardar({ ...foto, id: 'fica' });
    await aparelho.cofreFotos.descartar(foto.id);
    expect((await aparelho.banco.fotos.toArray()).map(({ id }) => id)).toEqual(['fica']);
  });

  it('duas abas que leram a mesma foto mandam uma cópia só', async () => {
    const { aparelho } = await comFotoAtrasada();
    let chegaram = 0;
    let soltar: () => void = () => undefined;
    const juntas = new Promise<void>((resolver) => {
      soltar = resolver;
    });
    const lerPendentes: CofreDeFotos['lerPendentes'] = async (fazendaId) => {
      const lidas = await aparelho.cofreFotos.lerPendentes(fazendaId);
      chegaram += 1;
      if (chegaram === 2) soltar();
      await juntas;
      return lidas;
    };
    const daAba = { ...aparelho.cofreFotos, lerPendentes };
    await Promise.all([outraAba(aparelho, 'aba-a', daAba)(), outraAba(aparelho, 'aba-b', daAba)()]);
    expect(await aparelho.banco.fotos.count()).toBe(1);
    expect(new Set(aparelho.fotos.recebidas().map(({ id }) => id)).size).toBe(1);
  });

  it('o envio pedido no botão espera o automático terminar', async () => {
    const { aparelho } = await comFotoAtrasada();
    const { guardarFoto } = aparelho.fotos.servidor;
    let abertos = 0;
    let maximo = 0;
    const lento: ServidorDeFotos['guardarFoto'] = async (foto) => {
      abertos += 1;
      maximo = Math.max(maximo, abertos);
      await new Promise((resolver) => setTimeout(resolver, 10));
      abertos -= 1;
      return guardarFoto(foto);
    };
    const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto').mockImplementation(lento);
    const envios = await Promise.all([aparelho.enviarFotos(), aparelho.enviarFotos()]);
    expect(envios).toEqual([sucesso({ enviadas: 1, restantes: 0 }), sucesso({ enviadas: 0, restantes: 0 })]);
    expect(maximo).toBe(1);
    expect(enviar).toHaveBeenCalledOnce();
  });

  it('um envio que quebra não impede o próximo', async () => {
    const { aparelho } = await comFotoAtrasada();
    vi.spyOn(aparelho.fotos.servidor, 'guardarFoto').mockRejectedValueOnce(new Error('quebrou'));
    await expect(aparelho.enviarFotos()).rejects.toThrow('quebrou');
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
  });
});

describe('SAA-263 · a limpeza não tira o lançamento corrigido que ainda tem foto para subir', () => {
  it('aceito há mais de 7 dias, com a foto ligada ao original: fica na fila até a foto subir', async () => {
    const { aparelho, novo } = await comFotoAtrasada();
    await aparelho.sincronizar({
      ...aparelho.rede.servidor,
      registrar: (_, enviados) =>
        Promise.resolve(sucesso(enviados.map(({ id }) => ({ id, situacao: 'aceito', erro: null })))),
    });
    await aparelho.banco.fila.update(novo, { enviadoEm: '2026-11-01T12:00:00.000Z' });
    const [item] = await aparelho.cofre.lerFila(I.fazenda);
    if (item === undefined) throw new Error('sem lançamento');
    const { tipo, payload, diaFato, registradoEm } = item.lancamento;
    const evento = { id: novo, tipo, diaFato, registradoEm, autorId: usuario.id, situacao: 'aceito' as const };
    const comOEvento = () => ({
      ...aparelho.rede.pacoteDeAgora(),
      eventos: [{ ...evento, payload: { ...payload } }],
    });
    await aparelho.cofre.guardarPacote(comOEvento());
    expect((await aparelho.lerFotos()).map(({ caso }) => caso)).toEqual(['aguardando']);
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
    await aparelho.cofre.guardarPacote(comOEvento());
    expect(await aparelho.cofre.lerFila(I.fazenda)).toEqual([]);
  });
});

describe('SAA-263 · a foto segue o lançamento corrigido duas vezes', () => {
  it('a foto que ficou no primeiro vai para o terceiro, sem copiar a já enviada', async () => {
    const { aparelho, antigo, novo } = await comLancamentoCorrigido();
    const enviada = await aparelho.fotografar(antigo);
    await aparelho.cofreFotos.marcar(enviada.id, 'enviada', null);
    await aparelho.fotografar(antigo);
    const terceiro = await rejeitarECorrigir(aparelho, novo);
    expect((await aparelho.lerFotos()).map(({ caso, foto }) => [caso, foto.eventoId])).toEqual([
      ['aguardando', terceiro],
    ]);
    expect((await aparelho.cofreFotos.lerDoEvento(I.fazenda, antigo)).map(({ id }) => id)).toEqual([enviada.id]);
  });
});

describe('SAA-263 · foto do lançamento que o servidor gravou na conta de quem enviou', () => {
  async function gravadoPara(autorId: string) {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const foto = await aparelho.fotografar(id);
    await aparelho.sincronizar();
    const pacote = aparelho.rede.pacoteDeAgora();
    const eventos = pacote.eventos.map((evento) => (evento.id === id ? { ...evento, autorId } : evento));
    await aparelho.cofre.guardarPacote({ ...pacote, eventos });
    return { aparelho, foto };
  }

  it('sobe com a sessão atual', async () => {
    const { aparelho } = await gravadoPara(COLEGA);
    expect((await aparelho.lerFotos(COLEGA)).map(({ caso }) => caso)).toEqual(['aguardando']);
    expect(await aparelho.enviarFotos(COLEGA)).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
  });

  it('se o servidor disser que é de outra pessoa, espera quem lançou e não tenta de novo', async () => {
    const { aparelho, foto } = await gravadoPara(COLEGA);
    aparelho.fotos.recusar(foto.id, 'foto_de_outra_pessoa');
    await aparelho.enviarFotos(COLEGA);
    expect((await aparelho.lerFotos(COLEGA)).map(({ caso }) => caso)).toEqual(['de_outra_pessoa']);
    aparelho.passarMinutos(120);
    const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto');
    await aparelho.enviarFotos(COLEGA);
    expect(enviar).not.toHaveBeenCalled();
  });

  it('gravado na conta de quem lançou, a outra pessoa não tenta', async () => {
    const { aparelho } = await gravadoPara(usuario.id);
    expect(await aparelho.enviarFotos(COLEGA)).toEqual(sucesso({ enviadas: 0, restantes: 1 }));
  });
});

describe('SAA-263 · a localização alcança a foto que trocou de id', () => {
  it('chega depois de duas correções e sobe com a foto', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const foto = await aparelho.fotografar(id);
    const terceiro = await rejeitarECorrigir(aparelho, await rejeitarECorrigir(aparelho, id));
    await aparelho.cofreFotos.completarLocalizacao(foto.id, LOCAL);
    expect(await aparelho.cofreFotos.lerDoEvento(I.fazenda, terceiro)).toMatchObject([LOCAL]);
    await aparelho.cofre.marcar([{ id: terceiro, situacao: 'aceito', erro: null, enviadoEm: null }]);
    await aparelho.enviarFotos();
    expect(aparelho.fotos.recebidas()).toMatchObject([LOCAL]);
  });

  it('alcança a cópia da foto já enviada', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const foto = await aparelho.fotografar(id);
    await aparelho.cofreFotos.marcar(foto.id, 'enviada', null);
    const novo = await rejeitarECorrigir(aparelho, id);
    await aparelho.cofreFotos.completarLocalizacao(foto.id, LOCAL);
    expect(await aparelho.cofreFotos.lerDoEvento(I.fazenda, novo)).toMatchObject([LOCAL]);
  });
});
