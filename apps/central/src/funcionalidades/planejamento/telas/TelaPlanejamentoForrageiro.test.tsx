import type { PlanejamentoForrageiroConsultado } from '@central/aplicacao';
import {
  BOIS_DO_EXEMPLO_DA_SPEC,
  criarLeitorDeVinculosEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  SO_O_PASTO_01,
} from '@central/aplicacao/testes';
import { ErroInterno } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';
import { comOrigem, comSinal, inteiro, toneladas } from '../exibicao.ts';

const PRIMEIRA_CARGA = { timeout: 20000 };

const TELA_INTEIRA = { timeout: 60000 };

const EXEMPLO_DA_SPEC = criarPlanejamentoDaFazendaExemploEmMemoria;

function abrirPlanejamento(cenario: CenarioDaCentral = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: '/fazendas/fazenda-exemplo/planejamento-forrageiro',
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

type Aberto = ReturnType<typeof abrirPlanejamento>;

async function abrirPlanejamentoPronto(cenario: CenarioDaCentral = {}): Promise<Aberto> {
  const aberto = abrirPlanejamento(cenario);
  await screen.findByRole('heading', { level: 2, name: 'Planejamento forrageiro 2026/27' }, PRIMEIRA_CARGA);
  return aberto;
}

function comOsBoisDaSpec(): CenarioDaCentral {
  return { planejamento: EXEMPLO_DA_SPEC({ pastagem: SO_O_PASTO_01, lotes: [BOIS_DO_EXEMPLO_DA_SPEC] }) };
}

async function planejamentoDoCasoDeUso(aberto: Aberto): Promise<PlanejamentoForrageiroConsultado> {
  const resultado = await aberto.casosDeUso.consultarPlanejamentoForrageiro({
    usuario: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
    fazendaId: 'fazenda-exemplo',
    ano: aberto.casosDeUso.anoDoPlanejamentoAtual(),
  });
  if (!resultado.ok) throw new ErroInterno(`O teste esperava o planejamento: ${JSON.stringify(resultado.erro)}`);
  return resultado.valor;
}

function linhaDo(nome: string): HTMLElement {
  const linha = screen
    .getAllByRole('row')
    .find((candidata) => within(candidata).queryByRole('rowheader', { name: nome }) !== null);
  if (linha === undefined) throw new ErroInterno(`Linha ${nome} não está na tabela`);
  return linha;
}

describe('DESIGN 2.2 · D-911 · T-234 · gráfico oferta × demanda por época com a faixa de déficit', TELA_INTEIRA, () => {
  it('cada época mostra oferta e demanda em t MS iguais ao caso de uso e o saldo escrito', async () => {
    const aberto = await abrirPlanejamentoPronto();
    const { balanco } = await planejamentoDoCasoDeUso(aberto);

    for (const [epoca, nome] of [
      ['aguas', 'Balanço das águas'],
      ['seca', 'Balanço da seca'],
    ] as const) {
      const cartao = screen.getByRole('region', { name: nome });
      const doCaso = balanco[epoca];
      expect(within(cartao).getByText(`${inteiro(toneladas(doCaso.ofertaEmKgMs))} t`)).toBeTruthy();
      expect(
        within(cartao).getByText(comOrigem(`${inteiro(toneladas(doCaso.demandaEmKgMs))} t`, doCaso.origem)),
      ).toBeTruthy();
      expect(within(cartao).getByText(comOrigem(comSinal(toneladas(doCaso.saldoEmKgMs)), doCaso.origem))).toBeTruthy();
    }
  });

  it('D-106 · BF-05 · no déficit a faixa vermelha aparece na oferta e o valor sai escrito com "Falta capim"', async () => {
    await abrirPlanejamentoPronto(comOsBoisDaSpec());

    const aguas = screen.getByRole('region', { name: 'Balanço das águas' });
    expect(within(aguas).getByText('Falta capim')).toBeTruthy();
    expect(within(aguas).getByText('−8')).toBeTruthy();
    expect(within(aguas).getByText('t MS de déficit · 37% da demanda')).toBeTruthy();
    expect(aguas.querySelector('[data-serie="deficit"]')).not.toBeNull();
    const seca = screen.getByRole('region', { name: 'Balanço da seca' });
    expect(within(seca).getByText('Sobra capim')).toBeTruthy();
    expect(seca.querySelector('[data-serie="deficit"]')).toBeNull();
  });
});

describe('E7.6 · E7.5 · D-101 · D-310 · balanço e carga × suporte mês a mês', TELA_INTEIRA, () => {
  it('mostra os 12 meses com o saldo do caso de uso e o selo de carga × suporte com palavra', async () => {
    const aberto = await abrirPlanejamentoPronto(comOsBoisDaSpec());
    const planejamento = await planejamentoDoCasoDeUso(aberto);
    const secao = within(screen.getByRole('region', { name: 'Balanço mês a mês' }));

    expect(planejamento.balancoMensal).toHaveLength(12);
    expect(secao.getAllByRole('row')).toHaveLength(13);
    const janeiro = planejamento.balancoMensal[0];
    if (janeiro === undefined) throw new ErroInterno('janeiro ausente no balanço mensal');
    const saldoDeJaneiro = comSinal(Math.round(toneladas(janeiro.saldoEmKgMs)));
    expect(secao.getAllByText((texto) => texto.startsWith(saldoDeJaneiro)).length).toBeGreaterThan(0);
    expect(planejamento.cargaSuporteMensal).toHaveLength(12);
    expect(secao.getAllByText(/^(Dentro|Atenção|Acima)$/).length).toBe(12);
  });
});

describe('spec 0006 BF-05 · tabela do balanço: no déficit, t de silagem e ha', TELA_INTEIRA, () => {
  it('o déficit das águas de 8 t MS vira ≈ 24 t de silagem e ≈ 0,6 ha de milho', async () => {
    await abrirPlanejamentoPronto(comOsBoisDaSpec());

    const silagem = screen.getByRole('region', { name: 'Silagem equivalente ao déficit' });
    expect(within(silagem).getByRole('heading', { name: 'Equivalente informativo do déficit das águas' })).toBeTruthy();
    expect(within(silagem).getByText('≈ 24')).toBeTruthy();
    expect(within(silagem).getByText('≈ 0,6')).toBeTruthy();
    expect(within(silagem).getByText(/^8 t MS ÷ 33% de MS = 24 t · ÷ 40 t\/ha = 0,6 ha/)).toBeTruthy();
  });
});

describe('D-140 · spec 0006 F-04 · premissas editáveis por lote', TELA_INTEIRA, () => {
  it('mostra a curva sugerida, o peso de venda e o mês em que o lote sai da conta', async () => {
    await abrirPlanejamentoPronto(comOsBoisDaSpec());

    const linha = linhaDo(BOIS_DO_EXEMPLO_DA_SPEC.nome);
    expect(
      within(linha).getByRole('combobox', { name: `Curva de ganho de ${BOIS_DO_EXEMPLO_DA_SPEC.nome}` }),
    ).toHaveProperty('value', 'Boi');
    expect(
      within(linha).getByRole('textbox', { name: `Peso de venda de ${BOIS_DO_EXEMPLO_DA_SPEC.nome}` }),
    ).toHaveProperty('value', '525');
    expect(within(linha).getByText(/^abr\/2027 · \d+ kg$/)).toBeTruthy();
  });

  it('trocar a curva e o peso de venda e salvar grava a premissa no rascunho e recalcula', async () => {
    const aberto = await abrirPlanejamentoPronto(comOsBoisDaSpec());
    const nome = BOIS_DO_EXEMPLO_DA_SPEC.nome;

    fireEvent.change(screen.getByRole('combobox', { name: `Curva de ganho de ${nome}` }), {
      target: { value: 'Garrote' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: `Peso de venda de ${nome}` }), { target: { value: '540' } });
    expect(screen.getByText(/salve o rascunho para recalcular/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Rascunho salvo. O balanço foi recalculado com as premissas.')).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByText(/salve o rascunho para recalcular/)).toBeNull();
    }, PRIMEIRA_CARGA);
    const rascunho = aberto.planejamento.planejamentos.guardados.at(-1)?.documento.rascunho;
    expect(rascunho?.conteudo.planejamento.premissas).toEqual([
      { loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, curva: { grupo: 'Garrote', pesoDeVendaEmQuilos: 540 } },
    ]);
  });

  it('"sem curva" deixa o lote com o peso de referência', async () => {
    await abrirPlanejamentoPronto(comOsBoisDaSpec());
    const nome = BOIS_DO_EXEMPLO_DA_SPEC.nome;

    fireEvent.change(screen.getByRole('combobox', { name: `Curva de ganho de ${nome}` }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() => {
      expect(within(linhaDo(nome)).getByText('fica com o peso de referência')).toBeTruthy();
    }, PRIMEIRA_CARGA);
  });
});

describe('D-915 · premissas da fazenda (oferta de forragem e consumo) com a origem do valor', TELA_INTEIRA, () => {
  it('sem ajuste mostra os valores do padrão Máxima', async () => {
    await abrirPlanejamentoPronto();

    const premissas = screen.getByRole('region', { name: 'Premissas desta versão' });
    expect(within(premissas).getByText('5% águas · 5% seca')).toBeTruthy();
    expect(within(premissas).getByText('2,5% do peso vivo')).toBeTruthy();
    expect(within(premissas).getAllByText('padrão Máxima').length).toBeGreaterThanOrEqual(2);
  });

  it('ajustar o consumo com justificativa grava o ajuste da fazenda e mostra a nova origem', async () => {
    const aberto = await abrirPlanejamentoPronto();

    fireEvent.click(screen.getByRole('button', { name: 'Editar parâmetros de manejo' }));
    const formulario = screen.getByRole('form', { name: 'Ajuste das premissas da fazenda' });
    fireEvent.change(within(formulario).getByRole('textbox', { name: 'Consumo' }), { target: { value: '3' } });
    fireEvent.change(within(formulario).getByRole('textbox', { name: 'Por que esta fazenda foge do padrão Máxima' }), {
      target: { value: 'Gado de recria mais pesado' },
    });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Salvar ajuste da fazenda' }));

    expect(await screen.findByText('3% do peso vivo', {}, PRIMEIRA_CARGA)).toBeTruthy();
    const premissas = screen.getByRole('region', { name: 'Premissas desta versão' });
    expect(within(premissas).getByText('ajuste da fazenda')).toBeTruthy();
    expect(within(premissas).getByText('Ajuste da fazenda: Gado de recria mais pesado')).toBeTruthy();
    expect(aberto.planejamento.ajustes.ajuste('fazenda-exemplo')?.ajuste).toEqual({
      justificativa: 'Gado de recria mais pesado',
      valores: { consumoDoPesoVivo: 0.03 },
    });
  });

  it('ajuste sem justificativa não é salvo e diz o que falta', async () => {
    await abrirPlanejamentoPronto();

    fireEvent.click(screen.getByRole('button', { name: 'Editar parâmetros de manejo' }));
    const formulario = screen.getByRole('form', { name: 'Ajuste das premissas da fazenda' });
    fireEvent.change(within(formulario).getByRole('textbox', { name: 'Consumo' }), { target: { value: '3' } });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Salvar ajuste da fazenda' }));

    expect(await within(formulario).findByRole('alert')).toHaveProperty(
      'textContent',
      'Escreva por que a fazenda foge do padrão Máxima.',
    );
  });
});

describe('D-349 · D-724 · recomendação escrita pelo consultor e publicação da versão', TELA_INTEIRA, () => {
  it('sem recomendação, Publicar fica bloqueado e diz o que falta', async () => {
    await abrirPlanejamentoPronto();

    expect(screen.getByRole('button', { name: 'Publicar v1' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Escreva a recomendação do consultor antes de publicar.')).toBeTruthy();
  });

  it('publica a v1 com a recomendação, fica só leitura e "Fazer nova versão" prepara a v2', async () => {
    const aberto = await abrirPlanejamentoPronto();

    fireEvent.change(screen.getByRole('textbox', { name: 'Recomendação do consultor' }), {
      target: { value: 'Plantar milho para silagem e vender os bois até abril.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));

    expect(await screen.findByText('Planejamento forrageiro publicado. A versão fica só leitura.')).toBeTruthy();
    expect(await screen.findByText('Publicado v1', {}, PRIMEIRA_CARGA)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Recomendação do consultor' })).toBeNull();
    expect(screen.getByText('Plantar milho para silagem e vender os bois até abril.')).toBeTruthy();
    const documento = aberto.planejamento.planejamentos.guardados.at(-1)?.documento;
    expect(documento?.versoes.map(({ numero, conteudo }) => [numero, conteudo.recomendacao])).toEqual([
      [1, 'Plantar milho para silagem e vender os bois até abril.'],
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Fazer nova versão' }));
    expect(screen.getByRole('button', { name: 'Publicar v2' })).toBeTruthy();
    expect(screen.getByText(/^baseado na v1/)).toBeTruthy();
  });

  it('D-714 · o consultor secundário escreve, mas só o responsável publica', async () => {
    const secundario = {
      id: CONSULTOR_DE_TESTE.usuarioId,
      vinculos: [{ papel: 'consultor_secundario', fazendaId: 'fazenda-exemplo' }],
      equipeMaxima: ['consultor'],
    } as const;
    await abrirPlanejamentoPronto({
      vinculos: criarLeitorDeVinculosEmMemoria({ [CONSULTOR_DE_TESTE.usuarioId]: secundario }),
    });

    fireEvent.change(screen.getByRole('textbox', { name: 'Recomendação do consultor' }), {
      target: { value: 'Manter.' },
    });

    expect(screen.getByRole('button', { name: 'Publicar v1' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Só o consultor responsável pela fazenda publica o planejamento forrageiro.')).toBeTruthy();
  });
});

describe('ENG-059 · estados da tela', TELA_INTEIRA, () => {
  it('carregando: esqueleto com a forma da tela enquanto calcula', async () => {
    abrirPlanejamento({ vinculos: { lerUsuarioNaFazenda: () => new Promise(() => undefined) } });

    expect(await screen.findByText('Calculando o planejamento forrageiro…', {}, PRIMEIRA_CARGA)).toBeTruthy();
  });

  it('vazio: fazenda sem pastos explica e leva para a aba Pastos', async () => {
    abrirPlanejamento({
      planejamento: EXEMPLO_DA_SPEC({ pastagem: { pastos: [], parametros: [], vedacoes: [] } }),
    });

    expect(await screen.findByRole('heading', { name: 'Nenhum pasto com parâmetros' }, PRIMEIRA_CARGA)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir para Pastos' }).getAttribute('href')).toBe(
      '/fazendas/fazenda-exemplo/pastos',
    );
  });

  it('vazio: fazenda sem lotes explica de onde vem a demanda', async () => {
    abrirPlanejamento({ planejamento: EXEMPLO_DA_SPEC({ lotes: [] }) });

    expect(await screen.findByRole('heading', { name: 'Nenhum lote ativo' }, PRIMEIRA_CARGA)).toBeTruthy();
  });

  it('sem sinal: aviso neutro que diz que o planejamento precisa de internet', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({
      [CONSULTOR_DE_TESTE.usuarioId]: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
    });
    vinculos.falharAoLer({ codigo: 'sem_conexao' });
    abrirPlanejamento({ vinculos });

    expect(await screen.findByText('Sem sinal', {}, PRIMEIRA_CARGA)).toBeTruthy();
  });

  it('erro: servidor fora mostra o que houve e o caminho de saída', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({});
    vinculos.falharAoLer({ codigo: 'falha_no_servidor' });
    abrirPlanejamento({ vinculos });

    expect(await screen.findByText('O servidor não respondeu', {}, PRIMEIRA_CARGA)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('D-714 · sem permissão: quem não tem vínculo com a fazenda não vê o planejamento', async () => {
    abrirPlanejamento({ vinculos: criarLeitorDeVinculosEmMemoria({}) });

    expect(
      await screen.findByRole('heading', { name: 'Você não tem acesso ao planejamento desta fazenda' }, PRIMEIRA_CARGA),
    ).toBeTruthy();
  });
});
