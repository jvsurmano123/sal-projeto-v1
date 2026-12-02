import { describe, expect, it } from 'vitest';
import { VERSAO_REGRA_DO_PADRAO_DE_MANEJO, versaoVigente } from '@central/dominio';
import { diaDeTeste } from '@central/dominio/testes';
import {
  CONSULTOR,
  DIRETORIA_TECNICA,
  GESTOR,
  montarCenarioDosPadroes,
  PADRAO_DO_NUCLEO,
  padraoComConsumo,
  PUBLICACAO,
  publicarPadraoDoNucleo,
} from '../../testes/cenarioDosPadroes.ts';

const CURVA_QUE_SOMA_99 = [0.15, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

describe('D-047 · D-722 · publicarPadrao: publicar gera nova versão e a publicada não muda', () => {
  it('publica a v1 no dia da Máxima com a versão da regra e fecha o rascunho', async () => {
    const cenario = montarCenarioDosPadroes();
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO });

    const publicado = await cenario.publicarPadrao(PUBLICACAO);

    expect(publicado).toEqual({
      ok: true,
      valor: {
        rascunho: null,
        versoes: [
          {
            numero: 1,
            conteudo: PADRAO_DO_NUCLEO,
            vigenteDesde: diaDeTeste('2027-01-10'),
            versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
          },
        ],
      },
    });
    expect(cenario.padroes.documento()).toEqual(publicado.ok ? publicado.valor : undefined);
  });

  it('publicar de novo gera a v2 e mantém a v1 igual', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    const v1 = cenario.padroes.documento()?.versoes[0];
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: padraoComConsumo(0.022) });

    const publicado = await cenario.publicarPadrao(PUBLICACAO);

    if (!publicado.ok) throw new Error(`publicação falhou: ${publicado.erro.codigo}`);
    expect(versaoVigente(publicado.valor)?.numero).toBe(2);
    expect(versaoVigente(publicado.valor)?.conteudo).toEqual(padraoComConsumo(0.022));
    expect(publicado.valor.versoes[0]).toEqual(v1);
  });

  it('recusa publicar sem rascunho', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect(await cenario.publicarPadrao(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });

  it('recusa publicar quando o padrão nunca foi editado', async () => {
    const cenario = montarCenarioDosPadroes();

    expect(await cenario.publicarPadrao(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });
});

describe('D-915 · spec 0005 (4.3) · curva que não soma 100% não publica', () => {
  it('recusa com o grupo da curva e mantém o rascunho sem versão nova', async () => {
    const cenario = montarCenarioDosPadroes();
    const curva = { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: CURVA_QUE_SOMA_99 };
    const padrao = { ...PADRAO_DO_NUCLEO, curvasDeGanho: [{ grupo: 'Repasse', curva }] };
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao });

    const publicado = await cenario.publicarPadrao(PUBLICACAO);

    expect(publicado).toMatchObject({
      ok: false,
      erro: {
        codigo: 'conteudo_invalido',
        motivo: {
          codigo: 'curva_de_ganho_invalida',
          grupo: 'Repasse',
          motivo: { codigo: 'curva_de_ganho_nao_soma_1' },
        },
      },
    });
    expect(cenario.padroes.documento()?.versoes).toEqual([]);
    expect(cenario.padroes.documento()?.rascunho?.conteudo).toEqual(padrao);
  });
});

describe('D-046 · só a diretoria técnica publica padrão', () => {
  it.each([
    ['o consultor', CONSULTOR],
    ['o gestor', GESTOR],
  ])('%s não publica', async (_ator, usuario) => {
    const cenario = montarCenarioDosPadroes();
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO });

    expect(await cenario.publicarPadrao({ ...PUBLICACAO, usuario })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: 'publicar_padroes_maxima' },
    });
    expect(cenario.padroes.documento()?.versoes).toEqual([]);
  });

  it('devolve a falha de conexão ao ler o padrão, sem publicar', async () => {
    const cenario = montarCenarioDosPadroes();
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: PADRAO_DO_NUCLEO });
    cenario.padroes.falharAoLer({ codigo: 'falha_no_servidor' });

    expect(await cenario.publicarPadrao(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
    expect(cenario.padroes.documento()?.versoes).toEqual([]);
  });
});
