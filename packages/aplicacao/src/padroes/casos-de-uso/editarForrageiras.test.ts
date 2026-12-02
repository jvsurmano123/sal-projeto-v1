import { describe, expect, it } from 'vitest';
import {
  CONSULTOR,
  DIRETORIA_TECNICA,
  GESTOR,
  montarCenarioDosPadroes,
  publicarForrageirasDoNucleo,
  TABELA_DO_NUCLEO,
  tabelaComBraquiarao,
} from '../../testes/cenarioDosPadroes.ts';

describe('D-046 · D-047 · T-602 · editarForrageiras: a diretoria técnica corrige a tabela em rascunho', () => {
  it('o primeiro rascunho nasce sem versão publicada', async () => {
    const cenario = montarCenarioDosPadroes();

    const editado = await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: TABELA_DO_NUCLEO });

    expect(editado).toEqual({
      ok: true,
      valor: { versoes: [], rascunho: { conteudo: TABELA_DO_NUCLEO, baseadoNa: null } },
    });
    expect(cenario.forrageiras.documento()).toEqual(editado.ok ? editado.valor : undefined);
  });

  it('D-047 · editar depois de publicar abre rascunho baseado na v1 e a v1 publicada não muda', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarForrageirasDoNucleo(cenario);
    const v1 = cenario.forrageiras.documento()?.versoes[0];
    const corrigida = tabelaComBraquiarao({ producaoPotencial: 12_000 });

    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: corrigida });

    expect(cenario.forrageiras.documento()).toEqual({ versoes: [v1], rascunho: { conteudo: corrigida, baseadoNa: 1 } });
  });

  it('T-602 · guarda no rascunho a célula inválida: a recusa é na publicação', async () => {
    const cenario = montarCenarioDosPadroes();
    const invalida = tabelaComBraquiarao({ diferimento: 12_000 });

    expect((await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: invalida })).ok).toBe(true);
  });

  it.each([
    ['o consultor', CONSULTOR],
    ['o gestor', GESTOR],
  ])('D-046 · %s não edita as forrageiras', async (_ator, usuario) => {
    const cenario = montarCenarioDosPadroes();

    expect(await cenario.editarForrageiras({ usuario, tabela: TABELA_DO_NUCLEO })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: 'editar_padroes_maxima' },
    });
    expect(cenario.forrageiras.documento()).toBeUndefined();
  });

  it('devolve a falha de conexão ao ler as forrageiras', async () => {
    const cenario = montarCenarioDosPadroes();
    cenario.forrageiras.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: TABELA_DO_NUCLEO })).toEqual({
      ok: false,
      erro: { codigo: 'sem_conexao' },
    });
  });
});
