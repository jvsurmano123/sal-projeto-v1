import type { LotacaoConsultada, LotacaoDoPastoCalculada } from '@central/aplicacao';
import {
  criarLeitorDeVinculosEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  idDoPasto,
  loteNoPasto,
  LOTES_DA_FAZENDA_EXEMPLO,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from '@central/aplicacao/testes';
import { ErroInterno, paraUaPorHectare } from '@central/dominio';
import { vedacaoDeTeste } from '@central/dominio/testes';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import axe, { type RunOptions } from 'axe-core';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';
import { ResumoDaPublicacao } from '../componentes/ResumoDaPublicacao.tsx';
import { comOrigem, comSinal, decimal, inteiro, percentual } from '../exibicao.ts';
import { estaForaDaFaixa } from '../pastosDaTabela.ts';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

function abrirLotacao(cenario: CenarioDaCentral = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: '/fazendas/fazenda-exemplo/lotacao',
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

type Aberta = ReturnType<typeof abrirLotacao>;

const PRIMEIRA_CARGA = { timeout: 5000 };

async function abrirLotacaoPronta(cenario: CenarioDaCentral = {}): Promise<Aberta> {
  const aberta = abrirLotacao(cenario);
  await screen.findByRole('heading', { level: 2, name: 'Carga suporte' }, PRIMEIRA_CARGA);
  return aberta;
}

async function lotacaoDoCasoDeUso(aberta: Aberta, epoca: 'aguas' | 'seca'): Promise<LotacaoConsultada> {
  const resultado = await aberta.casosDeUso.consultarLotacao({
    usuario: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
    fazendaId: 'fazenda-exemplo',
    epoca,
  });
  if (!resultado.ok) throw new ErroInterno(`O teste esperava a lotação: ${JSON.stringify(resultado.erro)}`);
  return resultado.valor;
}

function pastoCalculado(lotacao: LotacaoConsultada, numero: number): LotacaoDoPastoCalculada {
  const pasto = lotacao.pastos.find(({ pastoId }) => pastoId === idDoPasto(numero));
  if (pasto?.situacao !== 'calculada') throw new ErroInterno(`Pasto ${String(numero)} não foi calculado`);
  return pasto;
}

function linhaDo(nome: string): HTMLElement {
  const linha = screen
    .getAllByRole('row')
    .find((candidata) => within(candidata).queryByRole('rowheader', { name: new RegExp(`^${nome}`) }) !== null);
  if (linha === undefined) throw new ErroInterno(`Linha ${nome} não está na tabela`);
  return linha;
}

async function irParaSeca() {
  fireEvent.click(await screen.findByRole('button', { name: 'Seca · abr a out' }));
}

const TEMPO_DO_AXE = 30_000;

const TEMPO_DO_FLUXO = 15_000;

const REGRAS_DO_AXE: RunOptions = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  rules: { 'color-contrast': { enabled: false } },
};

describe('D-911 · T-232 · alternância Águas × Seca', () => {
  it('abre nas águas e a seca troca o destaque, a relação e o título da recomendação', async () => {
    await abrirLotacaoPronta();

    expect((await screen.findByRole('button', { name: 'Águas · nov a mar' })).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('region', { name: 'Fazenda · carga ÷ suporte nas águas' })).toBeTruthy();
    await irParaSeca();

    expect(screen.getByRole('button', { name: 'Seca · abr a out' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('region', { name: 'Fazenda · carga ÷ suporte na seca' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Recomendação de manejo para a seca' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Suporte seca ●/ })).toBeTruthy();
  });
});

describe('CD-16 · D-912 · cartões da fazenda iguais ao caso de uso', () => {
  it('na seca a Fazenda Exemplo fica em 103,7%, amarela, com a régua das faixas', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();

    const cartao = screen.getByRole('region', { name: 'Fazenda · carga ÷ suporte na seca' });
    expect(within(cartao).getByText('103,7%')).toBeTruthy();
    expect(within(cartao).getByText('Atenção').closest('[data-faixa]')?.getAttribute('data-faixa')).toBe('amarelo');
    expect(within(cartao).getByText('verde até 100% · amarelo até 110% · vermelho acima')).toBeTruthy();
    const fazenda = (await lotacaoDoCasoDeUso(aberta, 'seca')).fazenda;
    if (!fazenda.ok) throw new ErroInterno('A fazenda devia ter lotação');
    expect(
      within(cartao).getByText(
        `${inteiro(fazenda.valor.carga.kgPvPorHa)} de ${inteiro(fazenda.valor.suporte)} kg PV/ha · ${decimal(fazenda.valor.emUaPorHectare.carga)} de ${decimal(fazenda.valor.emUaPorHectare.suporte)} UA/ha`,
      ),
    ).toBeTruthy();
  });

  it('D-911 · suporte nas duas épocas em kg PV/ha e UA/ha e o saldo em cabeças da fazenda nas duas épocas', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();
    const [seca, aguas] = await Promise.all([lotacaoDoCasoDeUso(aberta, 'seca'), lotacaoDoCasoDeUso(aberta, 'aguas')]);
    if (!seca.fazenda.ok || !aguas.fazenda.ok) throw new ErroInterno('A fazenda devia ter lotação');

    const suporte = screen.getByRole('region', { name: 'Suporte da fazenda' });
    expect(within(suporte).getByText(inteiro(seca.fazenda.valor.suporteNasEpocas.nasAguas))).toBeTruthy();
    expect(within(suporte).getByText(inteiro(seca.fazenda.valor.suporteNasEpocas.naSeca))).toBeTruthy();
    expect(
      within(suporte).getByText(
        `kg PV/ha · ${decimal(paraUaPorHectare(seca.fazenda.valor.suporteNasEpocas.naSeca))} UA/ha`,
      ),
    ).toBeTruthy();
    const saldo = screen.getByRole('region', { name: 'Saldo em cabeças' });
    const saldoNaSeca = seca.fazenda.valor.saldoEmCabecas;
    const saldoNasAguas = aguas.fazenda.valor.saldoEmCabecas;
    if (saldoNaSeca.situacao !== 'calculado' || saldoNasAguas.situacao !== 'calculado') {
      throw new ErroInterno('A fazenda devia ter saldo');
    }
    expect(within(saldo).getByText(comSinal(saldoNaSeca.cabecas))).toBeTruthy();
    expect(within(saldo).getByText(comSinal(saldoNasAguas.cabecas))).toBeTruthy();
    expect(within(saldo).getByText('passam na seca · 447 cab hoje')).toBeTruthy();
  });

  it('CD-20 · D-918 · % de pastos ocupados dentro do suporte e % de lotes no tamanho, com a meta do padrão', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();
    const { indicadores } = await lotacaoDoCasoDeUso(aberta, 'seca');
    if (!indicadores.pastosDentroDoSuporte.ok) throw new ErroInterno('Devia ter pastos ocupados');

    const lotes = screen.getByRole('region', { name: 'dos lotes no tamanho máximo' });
    expect(within(lotes).getByText('71%')).toBeTruthy();
    expect(within(lotes).getByText('5 de 7 lotes · meta 97%')).toBeTruthy();
    expect(within(lotes).getByText('Abaixo da meta')).toBeTruthy();
    const pastos = screen.getByRole('region', { name: 'dos pastos ocupados dentro do suporte' });
    expect(within(pastos).getByText(percentual(indicadores.pastosDentroDoSuporte.valor.percentual))).toBeTruthy();
    expect(within(pastos).getByText(/de 5 pastos ocupados · meta 90%/)).toBeTruthy();
  });
});

describe('D-310 · D-141 · tabela por pasto igual ao caso de uso', () => {
  it('Pasto 01: suporte nas duas épocas em kg PV/ha e UA/ha, carga, relação com a faixa e saldo em cabeças', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();
    const pasto = pastoCalculado(await lotacaoDoCasoDeUso(aberta, 'seca'), 1);
    if (pasto.lotacao.situacao !== 'ocupado' || pasto.lotacao.relacao.situacao !== 'calculada') {
      throw new ErroInterno('O Pasto 01 devia estar ocupado');
    }

    const linha = within(linhaDo('Pasto 01'));
    expect(linha.getByText(inteiro(pasto.suporteNasEpocas.nasAguas))).toBeTruthy();
    expect(linha.getByText(decimal(paraUaPorHectare(pasto.suporteNasEpocas.naSeca)))).toBeTruthy();
    expect(linha.getByText(inteiro(pasto.lotacao.carga.kgPvPorHa))).toBeTruthy();
    expect(linha.getByText(decimal(paraUaPorHectare(pasto.lotacao.carga.kgPvPorHa)))).toBeTruthy();
    expect(linha.getByText(new RegExp(`· ${percentual(pasto.lotacao.relacao.valor)}$`))).toBeTruthy();
    expect(linha.getByText(comSinal(pasto.lotacao.saldoEmCabecas.cabecas))).toBeTruthy();
    expect(linha.getByText('Sede · Braquiarão · 146 cab')).toBeTruthy();
  });

  it('a linha da fazenda soma com a relação da fazenda e conta os pastos mostrados', async () => {
    await abrirLotacaoPronta();
    await irParaSeca();

    const total = within(linhaDo('Fazenda · 36 pastos'));
    expect(total.getByText('103,7% · Atenção')).toBeTruthy();
    expect(total.getByText('Mostrando 36 de 36')).toBeTruthy();
  });

  it('D-043 · lote com peso estimado deixa a carga, a faixa e o saldo do pasto com "≈"', async () => {
    const lotes = [
      loteNoPasto({
        loteId: 'lote-estimado',
        pasto: 1,
        categoria: 'garrote',
        cabecas: 146,
        quilos: 330,
        origem: 'estimado',
      }),
      ...LOTES_DA_FAZENDA_EXEMPLO.slice(2),
    ];
    const aberta = await abrirLotacaoPronta({ lotacao: criarLotacaoDaFazendaExemploEmMemoria({ lotes }) });
    await irParaSeca();
    const pasto = pastoCalculado(await lotacaoDoCasoDeUso(aberta, 'seca'), 1);
    if (pasto.lotacao.situacao !== 'ocupado') throw new ErroInterno('O Pasto 01 devia estar ocupado');

    const linha = within(linhaDo('Pasto 01'));
    expect(linha.getByText(comOrigem(inteiro(pasto.lotacao.carga.kgPvPorHa), 'estimado'))).toBeTruthy();
    expect(linha.getByText(/^≈ (Dentro|Atenção|Acima) · /)).toBeTruthy();
    expect(linha.getByText(comOrigem(comSinal(pasto.lotacao.saldoEmCabecas.cabecas), 'estimado'))).toBeTruthy();
  });

  it('o filtro "Só fora da faixa" deixa só os pastos amarelos e vermelhos', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();
    const foraDaFaixa = (await lotacaoDoCasoDeUso(aberta, 'seca')).pastos.filter(estaForaDaFaixa);

    fireEvent.click(screen.getByRole('button', { name: 'Só fora da faixa' }));

    const nomes = screen.getAllByRole('rowheader').map((celula) => celula.firstChild?.textContent);
    expect(nomes).toEqual([...foraDaFaixa.map(({ nome }) => nome), 'Fazenda · 36 pastos']);
  });
});

describe('D-099 · recomendação escrita pelo consultor', () => {
  it('por pasto só nos pastos fora da faixa, e a geral da fazenda', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();
    const lotacao = await lotacaoDoCasoDeUso(aberta, 'seca');
    const foraDaFaixa = lotacao.pastos.filter(estaForaDaFaixa);
    const dentro = lotacao.pastos.find((pasto) => pasto.situacao === 'calculada' && !estaForaDaFaixa(pasto));
    if (foraDaFaixa.length === 0 || dentro === undefined)
      throw new ErroInterno('A seca devia ter pastos dos dois tipos');

    const campos = screen.getAllByRole('textbox', { name: /^Recomendação para o / });
    expect(campos.map((campo) => campo.getAttribute('aria-label'))).toEqual(
      foraDaFaixa.map(({ nome }) => `Recomendação para o ${nome}`),
    );
    expect(within(linhaDo(dentro.nome)).queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Recomendação de manejo para a seca' })).toBeTruthy();
  });

  it('sem a recomendação geral, Publicar fica bloqueado e diz o que falta', async () => {
    await abrirLotacaoPronta();

    const publicar = await screen.findByRole('button', { name: 'Publicar v1' });

    expect(publicar).toHaveProperty('disabled', true);
    expect(screen.getByText('Escreva a recomendação geral antes de publicar.')).toBeTruthy();
  });

  it('D-714 · o consultor secundário escreve, mas só o responsável publica', async () => {
    const secundario = {
      id: CONSULTOR_DE_TESTE.usuarioId,
      vinculos: [{ papel: 'consultor_secundario', fazendaId: 'fazenda-exemplo' }],
      equipeMaxima: ['consultor'],
    } as const;
    await abrirLotacaoPronta({
      vinculos: criarLeitorDeVinculosEmMemoria({ [CONSULTOR_DE_TESTE.usuarioId]: secundario }),
    });

    fireEvent.change(await screen.findByRole('textbox', { name: 'Recomendação de manejo para as águas' }), {
      target: { value: 'Manter.' },
    });

    expect(screen.getByRole('button', { name: 'Publicar v1' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Só o consultor responsável pela fazenda publica a lotação.')).toBeTruthy();
  });
});

describe('D-724 · T-290 · publicar mostra o resumo, cria a versão e a versão publicada fica só leitura', () => {
  it('salva o rascunho, mostra o resumo e, ao confirmar, publica a v1 só leitura', async () => {
    const aberta = await abrirLotacaoPronta();
    await irParaSeca();
    const foraDaFaixa = (await lotacaoDoCasoDeUso(aberta, 'seca')).pastos.filter(estaForaDaFaixa);
    const primeiro = foraDaFaixa.at(0);
    if (primeiro === undefined) throw new ErroInterno('A seca devia ter pasto fora da faixa');
    fireEvent.change(screen.getByRole('textbox', { name: `Recomendação para o ${primeiro.nome}` }), {
      target: { value: 'Tirar 20 garrotes até 15/12.' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Recomendação de manejo para a seca' }), {
      target: { value: 'Fazenda em atenção na seca: aliviar os pastos amarelos.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));

    const resumo = await screen.findByRole('dialog', { name: 'Publicar a lotação v1?' });
    expect(within(resumo).getByText('103,7% · Atenção')).toBeTruthy();
    expect(within(resumo).getByText('1 recomendação')).toBeTruthy();
    expect(within(resumo).getByText(`${String(foraDaFaixa.length)} pastos`)).toBeTruthy();
    expect(aberta.lotacao.documentos.guardados.at(-1)?.documento.versoes).toEqual([]);
    fireEvent.click(within(resumo).getByRole('button', { name: 'Publicar v1' }));

    expect(await screen.findByText('Lotação publicada. A versão fica só leitura.')).toBeTruthy();
    expect(await screen.findByText('Publicada v1')).toBeTruthy();
    expect(screen.queryAllByRole('textbox', { name: /^Recomendação/ })).toEqual([]);
    expect(screen.getByText('Tirar 20 garrotes até 15/12.')).toBeTruthy();
    const documento = aberta.lotacao.documentos.guardados.at(-1)?.documento;
    expect(documento?.rascunho).toBeNull();
    expect(documento?.versoes.map(({ numero, conteudo }) => [numero, conteudo.recomendacao])).toEqual([
      [
        1,
        {
          geral: 'Fazenda em atenção na seca: aliviar os pastos amarelos.',
          porPasto: [{ pastoId: primeiro.pastoId, texto: 'Tirar 20 garrotes até 15/12.' }],
        },
      ],
    ]);
  });

  it('cancelar o resumo não publica e Esc fecha o resumo', async () => {
    const aberta = await abrirLotacaoPronta();
    fireEvent.change(await screen.findByRole('textbox', { name: 'Recomendação de manejo para as águas' }), {
      target: { value: 'Manter a lotação.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));
    const resumo = await screen.findByRole('dialog');
    expect(document.activeElement).toBe(within(resumo).getByRole('button', { name: 'Publicar v1' }));

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(aberta.lotacao.documentos.guardados.at(-1)?.documento.versoes).toEqual([]);
    expect(screen.getByText('Rascunho novo')).toBeTruthy();
  });

  it('Esc fecha o resumo já no commit em que ele aparece, antes de qualquer efeito passivo', async () => {
    const aberta = abrirLotacao();
    const lotacao = await lotacaoDoCasoDeUso(aberta, 'aguas');
    const cancelar = vi.fn();
    const caixa = document.createElement('div');
    document.body.appendChild(caixa);
    const raiz = createRoot(caixa);
    const ambienteAnterior = globalThis.IS_REACT_ACT_ENVIRONMENT;
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      const apagou = new Promise<void>((resolver) => {
        const observador = new MutationObserver(() => {
          if (caixa.querySelector('[role="dialog"]') === null) return;
          observador.disconnect();
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          resolver();
        });
        observador.observe(caixa, { childList: true, subtree: true });
      });
      raiz.render(
        <ResumoDaPublicacao
          lotacao={lotacao}
          recomendacao={{ geral: 'Manter a lotação.', porPasto: [] }}
          versao={1}
          publicando="nao"
          erro={undefined}
          aoConfirmar={() => undefined}
          aoCancelar={cancelar}
        />,
      );
      await apagou;
      expect(cancelar).toHaveBeenCalledTimes(1);
    } finally {
      raiz.unmount();
      caixa.remove();
      globalThis.IS_REACT_ACT_ENVIRONMENT = ambienteAnterior;
    }
  });

  it(
    '"Fazer nova versão" abre um rascunho baseado na v1 e o próximo é a v2',
    async () => {
      await abrirLotacaoPronta();
      fireEvent.change(await screen.findByRole('textbox', { name: 'Recomendação de manejo para as águas' }), {
        target: { value: 'Manter a lotação.' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publicar v1' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Fazer nova versão' }));

      expect(screen.getByText('baseado na v1')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Publicar v2' })).toBeTruthy();
      expect(screen.getByRole('textbox', { name: 'Recomendação de manejo para as águas' })).toHaveProperty(
        'value',
        'Manter a lotação.',
      );
    },
    TEMPO_DO_FLUXO,
  );
});

describe('D-844 · nada some em silêncio na lotação', () => {
  it(
    'pasto sem parâmetros aparece "a revisar" e lote em pasto desconhecido vira aviso',
    async () => {
      const lotacao = criarLotacaoDaFazendaExemploEmMemoria({
        pastagem: {
          ...PASTAGEM_DA_FAZENDA_EXEMPLO,
          parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.filter(({ pastoId }) => pastoId !== idDoPasto(24)),
        },
        lotes: [
          ...LOTES_DA_FAZENDA_EXEMPLO,
          loteNoPasto({ loteId: 'lote-perdido', pasto: 99, categoria: 'garrote', cabecas: 30, quilos: 320 }),
        ],
      });
      await abrirLotacaoPronta({ lotacao });

      const linha = within(await screen.findByRole('row', { name: /^Pasto 24/ }));
      expect(linha.getByText('A revisar')).toBeTruthy();
      expect(linha.getByText(/ · 8 cab$/)).toBeTruthy();
      const avisos = within(screen.getByRole('region', { name: '2 avisos na conta da lotação' }));
      expect(
        avisos.getByText(
          'Pasto 24 está a revisar (sem parâmetros): 8 cabeças ficam fora da conta até completar o cadastro do pasto.',
        ),
      ).toBeTruthy();
      expect(
        avisos.getByText(
          'O lote lote-perdido está num pasto que não está cadastrado (pasto-99): 30 cabeças ficam fora da carga.',
        ),
      ).toBeTruthy();
      expect(screen.getByText('1 a revisar')).toBeTruthy();
    },
    TEMPO_DO_FLUXO,
  );
});

describe('ENG-059 · os cinco estados da tela', () => {
  it('carregando: esqueleto com a forma da tela enquanto calcula', async () => {
    abrirLotacao({ vinculos: { lerUsuarioNaFazenda: () => new Promise(() => undefined) } });

    expect(await screen.findByText('Calculando a lotação…', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('vazio: fazenda sem pastos explica e leva para a aba Pastos', async () => {
    abrirLotacao({
      lotacao: criarLotacaoDaFazendaExemploEmMemoria({ pastagem: { pastos: [], parametros: [], vedacoes: [] } }),
    });

    expect(await screen.findByRole('heading', { name: 'Nenhum pasto cadastrado' }, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir para Pastos' }).getAttribute('href')).toBe(
      '/fazendas/fazenda-exemplo/pastos',
    );
  });

  it('sem sinal: aviso neutro que diz que a lotação precisa de internet', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({
      [CONSULTOR_DE_TESTE.usuarioId]: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
    });
    vinculos.falharAoLer({ codigo: 'sem_conexao' });
    abrirLotacao({ vinculos });

    expect(await screen.findByText('Sem sinal', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('A lotação precisa de internet. Confira a conexão e tente de novo.')).toBeTruthy();
  });

  it('erro: servidor fora mostra o que houve e o caminho de saída', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({});
    vinculos.falharAoLer({ codigo: 'falha_no_servidor' });
    abrirLotacao({ vinculos });

    expect(await screen.findByText('O servidor não respondeu', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('D-714 · sem permissão: quem não tem vínculo com a fazenda não vê a lotação', async () => {
    abrirLotacao({ vinculos: criarLeitorDeVinculosEmMemoria({}) });

    expect(
      await screen.findByRole('heading', { name: 'Você não tem acesso à lotação desta fazenda' }, { timeout: 5000 }),
    ).toBeTruthy();
  });
});

describe('T-232 · D-916 · D-917 · D-918 · o cadastro da lotação aparece na tela', () => {
  it('o suporte da fazenda mostra os dias de cada época', async () => {
    await abrirLotacaoPronta();

    const suporte = within(screen.getByRole('region', { name: 'Suporte da fazenda' }));
    expect(suporte.getByText('Águas · 150 d')).toBeTruthy();
    expect(suporte.getByText('Seca · 215 d')).toBeTruthy();
  });

  it('o pasto vedado mostra até quando fica vedado', async () => {
    const pastagem = {
      ...PASTAGEM_DA_FAZENDA_EXEMPLO,
      vedacoes: [{ pastoId: idDoPasto(2), vedacao: vedacaoDeTeste('2026-11-15', '2027-04-15') }],
    };
    await abrirLotacaoPronta({ lotacao: criarLotacaoDaFazendaExemploEmMemoria({ pastagem }) });

    expect(within(linhaDo('Pasto 02')).getByText('Vedado até 15/04')).toBeTruthy();
  });

  it('lista os lotes acima do tamanho máximo com o limite e o excesso', async () => {
    const lotes = [
      ...LOTES_DA_FAZENDA_EXEMPLO,
      loteNoPasto({ loteId: 'G-04', pasto: 3, categoria: 'garrote', cabecas: 320, quilos: 300 }),
    ];
    await abrirLotacaoPronta({ lotacao: criarLotacaoDaFazendaExemploEmMemoria({ lotes }) });

    const bloco = within(screen.getByRole('region', { name: 'Lotes acima do máximo' }));
    expect(bloco.getByText('G-04 · Garrotes')).toBeTruthy();
    expect(bloco.getByText(/^320 de \d+$/)).toBeTruthy();
    expect(bloco.getByText(new RegExp(`de ${String(lotes.length)}$`))).toBeTruthy();
  });
});

describe('D-210 · Exportar a tabela por pasto', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('baixa a planilha com retiro, forrageira e os números de cada pasto', async () => {
    const arquivos: Blob[] = [];
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: (arquivo: Blob) => {
        arquivos.push(arquivo);
        return 'blob:planilha';
      },
      revokeObjectURL: () => undefined,
    });
    await abrirLotacaoPronta();

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));

    const texto = await arquivos[0]?.text();
    expect(texto).toContain('Pasto;Retiro;Forrageira;Cabeças;AEE ha');
    expect(texto).toContain('Pasto 01;Sede;Braquiarão;146;');
  });
});

describe('DESIGN.md seção 8 · no celular, cada pasto vira um cartão', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sem tabela larga: lista de cartões com a faixa e a recomendação', async () => {
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      matches: false,
      media: consulta,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await abrirLotacaoPronta();

    expect(screen.queryByRole('table')).toBeNull();
    const cartoes = within(screen.getByRole('list', { name: 'Pastos' })).getAllByRole('listitem');
    expect(cartoes.length).toBeGreaterThan(0);
    expect(within(cartoes[0] ?? document.body).getByRole('heading', { name: 'Pasto 01' })).toBeTruthy();
  });
});

describe('ENG-053 · D-745 · acessibilidade da lotação', () => {
  it(
    'axe não acha violação na tela pronta',
    async () => {
      await abrirLotacaoPronta();

      const resultado = await axe.run(document.body, REGRAS_DO_AXE);

      expect(resultado.violations.map(({ id, nodes }) => `${id}: ${String(nodes.length)}`)).toEqual([]);
    },
    TEMPO_DO_AXE,
  );
});
