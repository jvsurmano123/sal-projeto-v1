import 'fake-indexeddb/auto';
import { type FotoPendente } from '@central/aplicacao';
import { AGORA_NO_CAMPO } from '@central/aplicacao/testes';
import { falha, sucesso } from '@central/dominio';
import { IDS_DO_CAMPO as I } from '@central/dominio/testes';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { COLEGA, distribuicao, montar, sacosNaFoto, fecharAparelhos, correcaoDe } from './aparelhoDeTeste.ts';

afterEach(() => {
  vi.restoreAllMocks();
  fecharAparelhos();
});

describe('SAA-263 · placar 4 · a foto segue o lançamento corrigido', () => {
  it('rejeitado e corrigido: a foto pendente e a já enviada vão para o lançamento novo', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const enviada = await aparelho.fotografar(id);
    const pendente = await aparelho.fotografar(id);
    await aparelho.cofreFotos.marcar(enviada.id, 'enviada', null);
    await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    expect(await aparelho.corrigir(id, distribuicao(2))).toEqual(sucesso(null));
    const [item] = await aparelho.cofre.lerFila(I.fazenda);
    const novoId = item?.lancamento.id ?? '';
    expect(novoId).not.toBe(id);
    const doNovo = await aparelho.cofreFotos.lerDoEvento(I.fazenda, novoId);
    expect(doNovo).toHaveLength(2);
    expect(doNovo.map(({ id: foto }) => foto)).not.toContain(pendente.id);
    expect(doNovo.map(({ id: foto }) => foto)).not.toContain(enviada.id);
    expect(doNovo.every(({ situacao }) => situacao === 'aguardando_envio')).toBe(true);
    expect((await aparelho.cofreFotos.lerDoEvento(I.fazenda, id)).map(({ id: foto }) => foto)).toEqual([enviada.id]);
  });

  it('duas correções ao mesmo tempo do mesmo rejeitado geram um lançamento só', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    await aparelho.fotografar(id);
    await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    const resultados = await Promise.all([
      aparelho.corrigir(id, distribuicao(2)),
      aparelho.corrigir(id, distribuicao(2)),
    ]);
    expect(resultados.filter(({ ok }) => ok)).toHaveLength(1);
    expect(await aparelho.cofre.lerFila(I.fazenda)).toHaveLength(1);
    expect(await aparelho.banco.fotos.count()).toBe(1);
  });

  it('correção de distribuição rejeitada volta a apontar para o lançamento original', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const original = await aparelho.lancar();
    await aparelho.sincronizar();
    const correcao = await aparelho.lancar(correcaoDe(original));
    await aparelho.cofre.marcar([{ id: correcao, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    expect(await aparelho.corrigir(correcao, correcaoDe(original, 3))).toEqual(sucesso(null));
    await aparelho.sincronizar();
    expect(new Set(await aparelho.situacoes())).toEqual(new Set(['aceito']));
    expect(await sacosNaFoto(aparelho)).toBe(9);
  });

  it('foto guardada quando o lançamento já tinha sido corrigido sobe no lançamento novo', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    await aparelho.corrigir(id, distribuicao(2));
    const atrasada = await aparelho.fotografar(id);
    expect((await aparelho.lerFotos()).map(({ caso }) => caso)).toEqual(['aguardando']);
    const [item] = await aparelho.cofre.lerFila(I.fazenda);
    await aparelho.cofre.marcarEnviados(
      I.fazenda,
      [{ id: item?.lancamento.id ?? '', situacao: 'aceito', erro: null }],
      new Date(AGORA_NO_CAMPO).toISOString(),
    );
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 1, restantes: 0 }));
    expect(aparelho.fotos.recebidas().map(({ eventoId }) => eventoId)).toEqual([item?.lancamento.id]);
    expect(aparelho.fotos.recebidas()[0]?.id).not.toBe(atrasada.id);
    expect(await aparelho.banco.fotos.count()).toBe(1);
  });

  it('se o aplicativo falhar no meio da correção, o lançamento antigo e a foto ficam como estavam', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    const foto = await aparelho.fotografar(id);
    await aparelho.cofre.marcar([{ id, situacao: 'rejeitado', erro: null, enviadoEm: null }]);
    vi.spyOn(aparelho.banco.fila, 'delete').mockRejectedValueOnce(new Error('fechou no meio'));
    await expect(aparelho.corrigir(id, distribuicao(2))).rejects.toThrow('fechou no meio');
    const fila = await aparelho.cofre.lerFila(I.fazenda);
    expect(fila.map(({ lancamento, situacao }) => [lancamento.id, situacao])).toEqual([[id, 'rejeitado']]);
    expect(await aparelho.cofreFotos.lerDoEvento(I.fazenda, id)).toEqual([foto]);
  });

  it('descartado: a foto não fica pendente, não é enviada e não é apagada', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const id = await aparelho.lancar();
    await aparelho.fotografar(id);
    await aparelho.cofre.marcar([{ id, situacao: 'recusado', erro: null, enviadoEm: null }]);
    await aparelho.descartar(id);
    expect((await aparelho.lerFotos()).map(({ caso }) => caso)).toEqual(['sem_lancamento']);
    await aparelho.enviarFotos();
    expect(aparelho.fotos.recebidas()).toEqual([]);
    expect(await aparelho.banco.fotos.count()).toBe(1);
  });
});

describe('SAA-263 · placar 5 · foto com erro definitivo', () => {
  async function comTresFotos() {
    const aparelho = montar();
    await aparelho.sincronizar();
    const fotos: FotoPendente[] = [];
    for (let vez = 0; vez < 3; vez += 1) fotos.push(await aparelho.fotografar(await aparelho.lancar()));
    await aparelho.sincronizar();
    return { aparelho, fotos };
  }

  it.each(['foto_grande_demais', 'foto_invalida', 'campo_invalido'])(
    '%s não segura as outras e não é reenviada sozinha',
    async (codigo) => {
      const { aparelho, fotos } = await comTresFotos();
      const primeira = fotos[0]?.id ?? '';
      aparelho.fotos.recusar(primeira, codigo);
      const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto');
      expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 2, restantes: 1 }));
      expect((await aparelho.lerFotos()).map(({ foto, caso }) => [foto.id, caso])).toEqual([
        [primeira, 'arquivo_recusado'],
      ]);
      enviar.mockClear();
      await aparelho.enviarFotos();
      expect(enviar).not.toHaveBeenCalled();
    },
  );

  it('evento ainda não encontrado continua aguardando e é tentado de novo', async () => {
    const { aparelho, fotos } = await comTresFotos();
    const primeira = fotos[0]?.id ?? '';
    aparelho.fotos.recusar(primeira, 'evento_nao_encontrado');
    await aparelho.enviarFotos();
    expect((await aparelho.lerFotos()).map(({ caso }) => caso)).toEqual(['aguardando']);
    const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto');
    await aparelho.enviarFotos();
    expect(enviar).not.toHaveBeenCalled();
    aparelho.passarMinutos(2);
    await aparelho.enviarFotos();
    expect(enviar).toHaveBeenCalledOnce();
    aparelho.passarMinutos(2);
    await aparelho.enviarFotos();
    expect(enviar).toHaveBeenCalledOnce();
    aparelho.passarMinutos(2);
    await aparelho.enviarFotos();
    expect(enviar).toHaveBeenCalledTimes(2);
  });

  it('três fotos que sempre falham no servidor não seguram as que falharam uma vez', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const fotos: FotoPendente[] = [];
    for (let vez = 0; vez < 5; vez += 1) fotos.push(await aparelho.fotografar(await aparelho.lancar()));
    await aparelho.sincronizar();
    for (const { id } of fotos) {
      await aparelho.cofreFotos.marcar(id, 'falhou', { codigo: 'falha_no_servidor', campo: null });
    }
    const emOrdem = (await aparelho.cofreFotos.lerPendentes(I.fazenda)).map(({ id }) => id);
    for (const id of emOrdem.slice(0, 3)) aparelho.fotos.recusar(id, 'falha_no_servidor');
    await aparelho.enviarFotos();
    await aparelho.enviarFotos();
    expect(aparelho.fotos.recebidas().map(({ id }) => id)).toEqual(emOrdem.slice(3));
  });

  it.each(['nao_autenticado', 'pessoa_desativada', 'segundo_fator_pendente'])(
    '%s para a rodada sem marcar defeito em nenhuma foto',
    async (codigo) => {
      const { aparelho, fotos } = await comTresFotos();
      for (const { id } of fotos) aparelho.fotos.recusar(id, codigo);
      const enviar = vi.spyOn(aparelho.fotos.servidor, 'guardarFoto');
      await aparelho.enviarFotos();
      expect(enviar).toHaveBeenCalledOnce();
      expect((await aparelho.lerFotos()).map(({ foto }) => foto.situacao)).toEqual(Array(3).fill('aguardando_envio'));
    },
  );

  it('foto de outra pessoa espera quem lançou entrar neste aparelho', async () => {
    const { aparelho } = await comTresFotos();
    expect(await aparelho.enviarFotos(COLEGA)).toEqual(sucesso({ enviadas: 0, restantes: 3 }));
    expect((await aparelho.lerFotos(COLEGA)).map(({ caso }) => caso)).toEqual(Array(3).fill('de_outra_pessoa'));
    expect(await aparelho.enviarFotos()).toEqual(sucesso({ enviadas: 3, restantes: 0 }));
  });

  it('avisa quem observa quando só a situação da foto muda', async () => {
    const { aparelho, fotos } = await comTresFotos();
    const avisar = vi.fn();
    const parar = aparelho.cofreFotos.observar(avisar);
    await aparelho.cofreFotos.marcar(fotos[0]?.id ?? '', 'falhou', { codigo: 'foto_invalida', campo: null });
    await vi.waitFor(() => {
      expect(avisar).toHaveBeenCalled();
    });
    parar();
  });
});

describe('SAA-263 · placar 6 · troca de foto', () => {
  async function comFotoRecusada() {
    const aparelho = montar();
    await aparelho.sincronizar();
    const eventoId = await aparelho.lancar();
    const foto = await aparelho.fotografar(eventoId);
    await aparelho.cofreFotos.marcar(foto.id, 'falhou', { codigo: 'foto_grande_demais', campo: null });
    const [lida] = await aparelho.cofreFotos.lerDoEvento(I.fazenda, eventoId);
    if (lida === undefined) throw new Error('sem foto');
    return { aparelho, eventoId, lida };
  }

  it('a nova entra no mesmo lançamento e a antiga sai', async () => {
    const { aparelho, eventoId, lida } = await comFotoRecusada();
    expect((await aparelho.trocar(lida)).ok).toBe(true);
    const fotos = await aparelho.cofreFotos.lerDoEvento(I.fazenda, eventoId);
    expect(fotos.map(({ jpegBase64, situacao }) => [jpegBase64, situacao])).toEqual([['/9j/NOVA', 'aguardando_envio']]);
    expect(await aparelho.cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it.each(['add', 'delete'] as const)('se falhar em "%s", a antiga continua guardada e a nova não', async (passo) => {
    const { aparelho, eventoId, lida } = await comFotoRecusada();
    vi.spyOn(aparelho.banco.fotos, passo).mockRejectedValueOnce(new Error('sem espaço'));
    await expect(aparelho.trocar(lida)).rejects.toThrow('sem espaço');
    expect(await aparelho.cofreFotos.lerDoEvento(I.fazenda, eventoId)).toEqual([lida]);
  });

  it('não troca foto que ainda pode subir', async () => {
    const aparelho = montar();
    await aparelho.sincronizar();
    const foto = await aparelho.fotografar(await aparelho.lancar());
    expect(await aparelho.trocar(foto)).toEqual(falha({ codigo: 'foto_sem_defeito' }));
  });
});
