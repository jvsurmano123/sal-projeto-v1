import { describe, expect, it } from 'vitest';
import {
  CONSULTOR,
  DIRETORIA_TECNICA,
  GESTOR,
  montarCenarioDosPadroes,
  PADRAO_DO_NUCLEO,
  publicarPadraoDoNucleo,
} from '../../testes/cenarioDosPadroes.ts';
import { criarConsultarPadraoDeManejo } from './consultarPadraoDeManejo.ts';

function montar() {
  const cenario = montarCenarioDosPadroes();
  return { cenario, consultarPadraoDeManejo: criarConsultarPadraoDeManejo({ padroes: cenario.padroes }) };
}

describe('D-046 · D-047 · consultarPadraoDeManejo: a diretoria técnica abre as versões e o rascunho do padrão', () => {
  it('devolve as versões publicadas e o rascunho para a diretoria técnica', async () => {
    const { cenario, consultarPadraoDeManejo } = montar();
    await publicarPadraoDoNucleo(cenario);
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO });

    const consultado = await consultarPadraoDeManejo(DIRETORIA_TECNICA);

    expect(consultado.ok && consultado.valor?.versoes.map(({ numero }) => numero)).toEqual([1]);
    expect(consultado.ok && consultado.valor?.rascunho?.baseadoNa).toBe(1);
  });

  it('devolve vazio quando o padrão ainda não existe', async () => {
    expect(await montar().consultarPadraoDeManejo(DIRETORIA_TECNICA)).toEqual({ ok: true, valor: null });
  });

  it.each([
    ['consultor', CONSULTOR],
    ['gestor', GESTOR],
  ])('o %s não abre o editor de padrões', async (_papel, usuario) => {
    expect(await montar().consultarPadraoDeManejo(usuario)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: 'editar_padroes_maxima' },
    });
  });

  it('devolve a falha de conexão ao ler o padrão', async () => {
    const { cenario, consultarPadraoDeManejo } = montar();
    cenario.padroes.falharAoLer({ codigo: 'sem_conexao' });

    expect(await consultarPadraoDeManejo(DIRETORIA_TECNICA)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
