import { describe, expect, it } from 'vitest';
import { ErroInterno } from '@central/dominio';
import { FUSO, montarCenarioDoPan, PEDIDO, prepararPanDoExemplo } from '../../testes/cenarioDoPan.ts';

describe('D-302 · spec 0006 (R-07, R-11, PAN-15) · resumo do PAN', () => {
  it('PAN-15: Mineral M no ano com 2.324,6 kg, 94 sacos e R$ 6.508,88, sem versão anterior', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);

    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    expect(resumo.valor.conteudo).toBe('rascunho');
    expect(resumo.valor.versaoAnterior).toBeNull();
    expect(resumo.valor.diferencas).toEqual([]);
    const [mineral] = resumo.valor.calculo.totaisDoAno;
    expect(mineral?.suplemento).toBe('mineral-m');
    expect(mineral?.quilos).toBeCloseTo(2324.6, 6);
    expect(mineral?.sacos).toBe(94);
    expect(mineral?.custo).toBe(6508.88);
    expect(resumo.valor.calculo.custoDoAno).toBe(6508.88);
  });

  it('PAN-12: diferença para a versão anterior, por suplemento, em kg e R$', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan({ ...PEDIDO, fusoDaFazenda: FUSO });
    for (const mes of [1, 2]) {
      await cenario.editarCelulaDoPan({
        ...PEDIDO,
        categoria: 'garrote',
        mes,
        celula: { tipo: 'suplemento', suplementoId: 'mineral-m', consumo: 120 },
      });
    }

    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    expect(resumo.valor.versaoAnterior).toBe(1);
    const [diferenca] = resumo.valor.diferencas;
    expect(diferenca?.suplemento).toBe('mineral-m');
    expect(diferenca?.quilos).toBeCloseTo(295, 6);
    expect(diferenca?.custo).toBe(826);
    expect(diferenca?.meses.map(({ mes, quilos }) => [mes, Math.round(quilos * 10) / 10])).toEqual([
      [1, 155],
      [2, 140],
    ]);
  });

  it('sem rascunho, resume a versão vigente contra a anterior', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan({ ...PEDIDO, fusoDaFazenda: FUSO });

    const resumo = await cenario.resumoDoPan(PEDIDO);

    expect(resumo.ok && resumo.valor.conteudo).toBe('versao_vigente');
    expect(resumo.ok && resumo.valor.versaoAnterior).toBeNull();
  });

  it('P-05 e P-07: suplemento sem fórmula nem embalagem mostra "sem preço" e "sem peso do saco", sem chutar', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);
    await cenario.editarCelulaDoPan({
      ...PEDIDO,
      categoria: 'garrote',
      mes: 1,
      celula: { tipo: 'suplemento', suplementoId: 'importado', consumo: 50 },
    });

    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    expect(resumo.valor.calculo.totaisDoAno).toEqual([
      { suplemento: 'importado', quilos: 387.5, sacos: { tipo: 'sem_peso_do_saco' }, custo: { tipo: 'sem_preco' } },
    ]);
  });

  it('recusa resumir PAN que não existe', async () => {
    const cenario = montarCenarioDoPan();

    expect((await cenario.resumoDoPan(PEDIDO)).ok).toBe(false);
  });

  it('devolve a falha de conexão ao ler a nutrição', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    cenario.nutricao.falharAoLer({ codigo: 'falha_no_servidor' });

    expect(await cenario.resumoDoPan(PEDIDO)).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
  it('spec 0006 (R-03 a R-05) · janeiro do exemplo: Mineral M com 1.221,4 kg, 49 sacos e R$ 3.419,92, e o total do mês', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);

    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    const janeiro = resumo.valor.calculo.meses.find(({ mes }) => mes === 1);
    expect(janeiro?.quilos).toBeCloseTo(1221.4, 6);
    expect(janeiro?.sacos).toBe(49);
    expect(janeiro?.custo).toBe(3419.92);
    expect(resumo.valor.totaisDosMeses[0]).toEqual({
      mes: 1,
      quilos: 1221.4,
      custoConhecido: 3419.92,
      temSuplementoSemPreco: false,
    });
    expect(resumo.valor.totaisDasCategorias.map(({ categoria }) => categoria)).toEqual([
      'garrote',
      'vaca_com_cria',
      'bezerro_mamando',
    ]);
    expect(resumo.valor.versao.suplementos.map(({ suplemento }) => suplemento)).toEqual(['mineral-m']);
    expect(resumo.valor.versaoPublicada).toBeNull();
  });

  it('D-301 · spec 0006 (R-09) · lista as células sem plano antes de publicar', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.editarCelulaDoPan({ ...PEDIDO, categoria: 'garrote', mes: 3, celula: { tipo: 'vazia' } });

    const resumo = await cenario.resumoDoPan(PEDIDO);

    expect(resumo.ok && resumo.valor.pendencias).toEqual([{ categoria: 'garrote', mes: 3 }]);
  });

  it('T-220 · D-724 · mostra o que o rascunho mudou em relação à versão publicada', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan({ ...PEDIDO, fusoDaFazenda: FUSO });
    await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'garrote', mes: 2, cabecas: 200 });

    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    expect(resumo.valor.versaoPublicada).toBe(1);
    expect(resumo.valor.calculoAnterior?.custoDoAno).toBe(6508.88);
    expect(resumo.valor.alteracoes).toEqual([{ categoria: 'garrote', mes: 2, mudouCabecas: true, mudouPlano: false }]);
  });

  it('T-291 · o que mudou: devolve o conteúdo da versão anterior para comparar célula a célula', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    await cenario.publicarPan({ ...PEDIDO, fusoDaFazenda: FUSO });
    await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'garrote', mes: 2, cabecas: 200 });

    const resumo = await cenario.resumoDoPan(PEDIDO);

    if (!resumo.ok) throw new ErroInterno(`resumo falhou: ${resumo.erro.codigo}`);
    const antes = resumo.valor.conteudoAnterior?.celulas.find(
      ({ categoria, mes }) => categoria === 'garrote' && mes === 2,
    );
    expect(antes?.cabecas).toBe(250);
  });

  it('T-294 · histórico: cada versão publicada com o dia em que passou a valer', async () => {
    const cenario = montarCenarioDoPan();
    await prepararPanDoExemplo(cenario);
    const semVersao = await cenario.resumoDoPan(PEDIDO);
    await cenario.publicarPan({ ...PEDIDO, fusoDaFazenda: FUSO });

    const resumo = await cenario.resumoDoPan(PEDIDO);

    expect(semVersao.ok && semVersao.valor.historico).toEqual([]);
    expect(semVersao.ok && semVersao.valor.conteudoAnterior).toBeNull();
    expect(resumo.ok && resumo.valor.historico).toEqual([{ numero: 1, vigenteDesde: '2027-01-10' }]);
  });
});
