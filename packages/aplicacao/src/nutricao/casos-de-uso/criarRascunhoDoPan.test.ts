import { describe, expect, it } from 'vitest';
import { cabecasDeTeste } from '@central/dominio/testes';
import { ANO, FAZENDA, montarCenarioDoPan, PEDIDO, VAQUEIRO } from '../../testes/cenarioDoPan.ts';

describe('D-300 · D-078 · spec 0006 (P-01) · criar o rascunho do PAN', () => {
  it('cria o PAN do ano em branco com as cabeças do rebanho atual nos 12 meses e guarda', async () => {
    const cenario = montarCenarioDoPan();

    const criado = await cenario.criarRascunhoDoPan(PEDIDO);

    expect(criado.ok).toBe(true);
    const guardado = cenario.repositorio.documento(FAZENDA, ANO);
    expect(guardado?.versoes).toEqual([]);
    expect(guardado?.rascunho?.baseadoNa).toBeNull();
    const celulas = guardado?.rascunho?.conteudo.celulas ?? [];
    expect(celulas).toHaveLength(36);
    expect(celulas.every(({ celula }) => celula.tipo === 'vazia')).toBe(true);
    expect(celulas.filter(({ categoria }) => categoria === 'garrote').map(({ cabecas }) => cabecas)).toEqual(
      Array.from({ length: 12 }, () => cabecasDeTeste(250)),
    );
  });

  it('D-345: recusa criar um segundo PAN da mesma fazenda no mesmo ano', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(await cenario.criarRascunhoDoPan(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'pan_ja_existe', fazendaId: FAZENDA, ano: ANO },
    });
  });

  it('recusa ano inválido sem gravar nada', async () => {
    const cenario = montarCenarioDoPan();

    expect(await cenario.criarRascunhoDoPan({ ...PEDIDO, ano: 0 })).toEqual({
      ok: false,
      erro: { codigo: 'ano_do_pan_invalido', informado: 0 },
    });
    expect(cenario.repositorio.documento(FAZENDA, 0)).toBeUndefined();
  });

  it('D-714: quem não pode editar o PAN não cria', async () => {
    const cenario = montarCenarioDoPan();

    const criado = await cenario.criarRascunhoDoPan({ ...PEDIDO, usuario: VAQUEIRO });

    expect(criado).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'editar_pan', fazendaId: FAZENDA },
    });
    expect(cenario.repositorio.documento(FAZENDA, ANO)).toBeUndefined();
  });

  it('devolve a falha de conexão ao ler o rebanho', async () => {
    const cenario = montarCenarioDoPan();
    cenario.rebanho.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.criarRascunhoDoPan(PEDIDO)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
