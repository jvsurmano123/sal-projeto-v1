import { describe, expect, it } from 'vitest';
import { ErroInterno, VERSAO_REGRA_DO_PAN, versaoVigente } from '@central/dominio';
import { diaDeTeste, reaisPorKgDeTeste } from '@central/dominio/testes';
import {
  ANO,
  FAZENDA,
  FUSO,
  montarCenarioDoPan,
  PEDIDO,
  prepararPanDoExemplo,
  SECUNDARIO,
} from '../../testes/cenarioDoPan.ts';

const PUBLICACAO = { ...PEDIDO, fusoDaFazenda: FUSO } as const;

describe('D-301 · spec 0006 (R-09, PAN-10, PAN-11) · publicar só com o PAN completo', () => {
  it('PAN-10: recusa com célula vazia em categoria com cabeças e cita a categoria e o mês', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.editarCelulaDoPan({ ...PEDIDO, categoria: 'garrote', mes: 3, celula: { tipo: 'vazia' } });

    const publicado = await cenario.publicarPan(PUBLICACAO);

    expect(publicado).toEqual({
      ok: false,
      erro: {
        codigo: 'conteudo_invalido',
        motivo: { codigo: 'celulas_vazias_com_cabecas', celulas: [{ categoria: 'garrote', mes: 3 }] },
      },
    });
    expect(cenario.repositorio.documento(FAZENDA, ANO)?.versoes).toEqual([]);
  });

  it('PAN-11: publica com célula vazia em categoria com 0 cabeças', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'bezerro_mamando', mes: 3, cabecas: 0 });
    await cenario.editarCelulaDoPan({ ...PEDIDO, categoria: 'bezerro_mamando', mes: 3, celula: { tipo: 'vazia' } });

    expect((await cenario.publicarPan(PUBLICACAO)).ok).toBe(true);
  });
});

describe('D-722 · D-303 · spec 0006 (R-08, R-12, PAN-13) · publicar o PAN', () => {
  it('publica a v1 vigente no dia da fazenda, com as versões de padrão e da regra, e fecha o rascunho', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);

    const publicado = await cenario.publicarPan(PUBLICACAO);

    if (!publicado.ok) throw new ErroInterno(`publicação falhou: ${publicado.erro.codigo}`);
    const guardado = cenario.repositorio.documento(FAZENDA, ANO);
    expect(guardado).toEqual(publicado.valor);
    expect(guardado?.rascunho).toBeNull();
    const vigente = guardado === undefined ? undefined : versaoVigente(guardado);
    expect(vigente?.numero).toBe(1);
    expect(vigente?.vigenteDesde).toBe(diaDeTeste('2027-01-10'));
    expect(vigente?.versoesUsadas).toEqual({
      padroes: [{ tipo: 'categorias', numero: 3 }],
      regra: VERSAO_REGRA_DO_PAN,
    });
  });

  it('R-08: congela na versão o R$/kg e o peso do saco de cada suplemento usado', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);

    const publicado = await cenario.publicarPan(PUBLICACAO);

    if (!publicado.ok) throw new ErroInterno(`publicação falhou: ${publicado.erro.codigo}`);
    const suplementos = versaoVigente(publicado.valor)?.conteudo.suplementos ?? [];
    expect(suplementos.map(({ suplemento, pesoDoSaco }) => [suplemento, pesoDoSaco])).toEqual([['mineral-m', 25]]);
    expect(suplementos[0]?.custoPorKg).toBeCloseTo(2.8, 9);
  });

  it('PAN-13: o custo do insumo mudar depois não muda a versão publicada', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan(PUBLICACAO);

    cenario.nutricao.trocarCustoDoInsumo('nucleo-mineral', reaisPorKgDeTeste(9));
    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    expect(resumo.valor.calculo.custoDoAno).toBe(6508.88);
  });

  it('editar depois de publicar abre um rascunho baseado na v1 e publicar gera a v2', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan(PUBLICACAO);

    await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'garrote', mes: 12, cabecas: 200 });
    expect(cenario.repositorio.documento(FAZENDA, ANO)?.rascunho?.baseadoNa).toBe(1);
    const publicado = await cenario.publicarPan(PUBLICACAO);

    expect(publicado.ok && versaoVigente(publicado.valor)?.numero).toBe(2);
  });

  it('recusa publicar sem rascunho', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan(PUBLICACAO);

    expect(await cenario.publicarPan(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });

  it('D-714: o consultor secundário edita, mas não publica', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);

    expect(await cenario.publicarPan({ ...PUBLICACAO, usuario: SECUNDARIO })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'publicar_pan', fazendaId: FAZENDA },
    });
    expect(cenario.repositorio.documento(FAZENDA, ANO)?.versoes).toEqual([]);
  });

  it('devolve a falha de conexão ao ler as versões dos padrões, sem publicar', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    cenario.padroes.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.publicarPan(PUBLICACAO)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(cenario.repositorio.documento(FAZENDA, ANO)?.versoes).toEqual([]);
  });
});
