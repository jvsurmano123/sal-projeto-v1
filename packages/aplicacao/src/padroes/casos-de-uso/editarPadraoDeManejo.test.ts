import { describe, expect, it } from 'vitest';
import {
  CONSULTOR,
  DIRETORIA_TECNICA,
  GESTOR,
  montarCenarioDosPadroes,
  PADRAO_DO_NUCLEO,
  padraoComConsumo,
  publicarPadraoDoNucleo,
} from '../../testes/cenarioDosPadroes.ts';

describe('D-046 · D-047 · editarPadraoDeManejo: a diretoria técnica edita o padrão em rascunho', () => {
  it('o primeiro rascunho nasce sem versão publicada', async () => {
    const cenario = montarCenarioDosPadroes();

    const editado = await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO });

    expect(editado).toEqual({
      ok: true,
      valor: { versoes: [], rascunho: { conteudo: PADRAO_DO_NUCLEO, baseadoNa: null } },
    });
    expect(cenario.padroes.documento()).toEqual(editado.ok ? editado.valor : undefined);
  });

  it('editar depois de publicar abre rascunho baseado na v1 e a v1 publicada não muda (D-047)', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    const v1 = cenario.padroes.documento()?.versoes[0];

    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: padraoComConsumo(0.022) });

    const documento = cenario.padroes.documento();
    expect(documento?.rascunho).toEqual({ conteudo: padraoComConsumo(0.022), baseadoNa: 1 });
    expect(documento?.versoes).toEqual([v1]);
  });

  it('guarda no rascunho a curva que ainda não soma 100%: a recusa é na publicação', async () => {
    const cenario = montarCenarioDosPadroes();
    const curva = { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: [0.5, 0.4] };
    const padrao = { ...PADRAO_DO_NUCLEO, curvasDeGanho: [{ grupo: 'Repasse', curva }] };

    expect((await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao })).ok).toBe(true);
  });

  it.each([
    ['o consultor', CONSULTOR],
    ['o gestor', GESTOR],
  ])('%s não edita o padrão Máxima', async (_ator, usuario) => {
    const cenario = montarCenarioDosPadroes();

    expect(await cenario.editarPadraoDeManejo({ usuario, padrao: PADRAO_DO_NUCLEO })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: 'editar_padroes_maxima' },
    });
    expect(cenario.padroes.documento()).toBeUndefined();
  });

  it('devolve a falha de conexão ao ler o padrão', async () => {
    const cenario = montarCenarioDosPadroes();
    cenario.padroes.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO })).toEqual({
      ok: false,
      erro: { codigo: 'sem_conexao' },
    });
  });
});
