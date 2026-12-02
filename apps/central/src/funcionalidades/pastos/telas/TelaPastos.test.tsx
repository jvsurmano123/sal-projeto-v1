import type { LeitorDeVinculosNaFazenda } from '@central/aplicacao';
import { criarPastagemEditavelEmMemoria, criarPastosDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import axe, { type RunOptions } from 'axe-core';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';

const LISTA = '/fazendas/fazenda-exemplo/pastos';

function abrirPastos(cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: LISTA,
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

async function linhaDoPasto(nome: string) {
  const link = await screen.findByRole('link', { name: nome });
  const linha = link.closest('tr');
  if (linha === null) throw new Error(`linha do ${nome} não encontrada`);
  return within(linha);
}

function vinculosQueRespondem(resposta: Awaited<ReturnType<LeitorDeVinculosNaFazenda['lerUsuarioNaFazenda']>>) {
  return { lerUsuarioNaFazenda: () => Promise.resolve(resposta) } satisfies LeitorDeVinculosNaFazenda;
}

const TEMPO_DO_AXE = 30_000;

const TEMPO_DO_FLUXO = 15_000;

const REGRAS_DO_AXE: RunOptions = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  rules: { 'color-contrast': { enabled: false } },
};

describe('T-230 · D-912 · lista de pastos por retiro com área, forrageira, lote, carga ÷ suporte e faixa', () => {
  it('agrupa por retiro, com o resumo e a faixa do retiro em cor, ícone e palavra', async () => {
    abrirPastos();

    expect(await screen.findByRole('heading', { level: 2, name: 'Pastos' })).toBeTruthy();
    expect(screen.getByText('Pastagem · águas 2026/27')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retiro Sede' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Retiro Córrego' })).toBeTruthy();
    expect(screen.getByText(/16 pastos · [\d.,]+ ha efetivos · 277 cab/)).toBeTruthy();
  });

  it('cada pasto mostra forrageira, área, área efetiva, lotes com cabeças, a faixa e o saldo', async () => {
    abrirPastos();
    const pasto = await linhaDoPasto('Pasto 01');

    expect(pasto.getByText('Braquiarão')).toBeTruthy();
    expect(pasto.getByText('6,0')).toBeTruthy();
    expect(pasto.getByText('100%')).toBeTruthy();
    expect(pasto.getByText('G-01, G-02 · 146 cab')).toBeTruthy();
    const selo = pasto.getByText(/^Acima · [\d.]+%$/).parentElement;
    expect(selo?.dataset['estado']).toBe('danger');
    expect(selo?.querySelector('svg')).toBeTruthy();
    expect(pasto.getByText(/^−\d+$/)).toBeTruthy();
  });

  it('D-917 · o pasto vedado aparece como "vedado até dd/mm"', async () => {
    abrirPastos();

    expect((await linhaDoPasto('Pasto 20')).getByText('Vedado até 28/02')).toBeTruthy();
  });

  it('PR 336 · o pasto sem parâmetros aparece "a revisar" e o lote em pasto desconhecido vira aviso', async () => {
    abrirPastos();

    expect((await linhaDoPasto('Pasto 37')).getByText('A revisar')).toBeTruthy();
    const aviso = screen.getByRole('note');
    expect(within(aviso).getByText('1 pasto a revisar')).toBeTruthy();
    expect(within(aviso).getByText('Lote V-01 · 40 cab')).toBeTruthy();
  });

  it('a faixa filtra a lista com a contagem de cada faixa e fica no endereço', async () => {
    const { roteador } = abrirPastos();

    fireEvent.click(await screen.findByRole('button', { name: 'Vedado · 1' }));

    expect(screen.getByRole('button', { name: 'Vedado · 1' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Mostrando 1 de 37 pastos. Clicar na linha abre o pasto.')).toBeTruthy();
    expect(roteador.state.location.search).toBe('?faixa=vedado');
  });

  it('a busca olha o nome do pasto, do retiro e do lote', async () => {
    abrirPastos();

    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar pasto, retiro ou lote' }), {
      target: { value: 'G-03' },
    });

    expect(screen.getByRole('link', { name: 'Pasto 25' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Pasto 01' })).toBeNull();
  });

  it('busca sem resultado diz o que procurou e oferece limpar', async () => {
    abrirPastos();

    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar pasto, retiro ou lote' }), {
      target: { value: 'cabeceira' },
    });
    expect(screen.getByRole('heading', { name: 'Nenhum pasto corresponde a “cabeceira”' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));

    expect(await screen.findByRole('link', { name: 'Pasto 01' })).toBeTruthy();
  });

  it('clicar no pasto abre o cadastro e ajuste (T-231)', async () => {
    const { roteador } = abrirPastos();

    fireEvent.click(await screen.findByRole('link', { name: 'Pasto 01' }));

    await waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/fazendas/fazenda-exemplo/pastos/pasto-01');
    });
  });
});

describe('ENG-059 · estados da lista de pastos', () => {
  it('carregando mostra o esqueleto', async () => {
    abrirPastos();

    expect(await screen.findByRole('status', { name: '' })).toBeTruthy();
    expect(await screen.findByText('Carregando os pastos…')).toBeTruthy();
  });

  it('vazio diz que a fazenda não tem pasto cadastrado', async () => {
    const exemplo = criarPastosDaFazendaExemploEmMemoria();
    const vazia = criarPastagemEditavelEmMemoria('fazenda-exemplo', { pastos: [], parametros: [], vedacoes: [] });
    abrirPastos({ pastagem: { ...exemplo, pastagem: vazia } });

    expect(await screen.findByRole('heading', { name: 'Nenhum pasto cadastrado' })).toBeTruthy();
  });

  it('erro do servidor explica e deixa tentar de novo', async () => {
    const exemplo = criarPastosDaFazendaExemploEmMemoria();
    exemplo.pastagem.falharAoAcessar({ codigo: 'falha_no_servidor' });
    abrirPastos({ pastagem: exemplo });

    expect(await screen.findByText('Não foi possível abrir os pastos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('sem sinal avisa que precisa de internet, no neutro', async () => {
    abrirPastos({ vinculos: vinculosQueRespondem(falha({ codigo: 'sem_conexao' })) });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
    expect(
      screen.getByText('Os pastos precisam de internet para abrir. Confira a conexão e tente de novo.'),
    ).toBeTruthy();
  });

  it('D-714 · sem vínculo com a fazenda, a tela explica e oferece voltar', async () => {
    abrirPastos({
      vinculos: vinculosQueRespondem(sucesso({ id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: [] })),
    });

    expect(await screen.findByRole('heading', { name: 'Você não tem acesso aos pastos desta fazenda' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar à carteira' }).getAttribute('href')).toBe('/carteira');
  });
});

describe('T-230 · cochos, seleção, "+ Novo pasto" e "Excluir selecionados"', () => {
  it('a coluna Cochos mostra quantos cochos cada pasto tem', async () => {
    abrirPastos();
    await linhaDoPasto('Pasto 01');

    expect(screen.getByRole('columnheader', { name: 'Cochos' })).toBeTruthy();
    const linha = (await linhaDoPasto('Pasto 02')).getAllByRole('cell');
    expect(linha.at(-1)?.textContent).toBe('2');
  });

  it(
    '+ Novo pasto cadastra nome, retiro e área e abre o pasto para escolher a forrageira',
    async () => {
      const { roteador } = abrirPastos();
      fireEvent.click(await screen.findByRole('button', { name: 'Novo pasto' }));
      const dialogo = within(screen.getByRole('dialog', { name: 'Novo pasto' }));

      fireEvent.change(dialogo.getByRole('textbox', { name: 'Nome do pasto' }), { target: { value: 'Capão Novo' } });
      fireEvent.change(dialogo.getByRole('combobox', { name: 'Retiro' }), { target: { value: 'retiro-corrego' } });
      fireEvent.change(dialogo.getByRole('textbox', { name: /Área formada/ }), { target: { value: '42,5' } });
      fireEvent.click(dialogo.getByRole('button', { name: 'Cadastrar pasto' }));

      await waitFor(
        () => {
          expect(roteador.state.location.pathname).toBe('/fazendas/fazenda-exemplo/pastos/pasto-novo-1');
        },
        { timeout: 5000 },
      );
      expect(await screen.findByRole('heading', { level: 2, name: 'Capão Novo' }, { timeout: 5000 })).toBeTruthy();
    },
    TEMPO_DO_FLUXO,
  );

  it('o nome repetido aparece no campo, com o que fazer', async () => {
    abrirPastos();
    fireEvent.click(await screen.findByRole('button', { name: 'Novo pasto' }));
    const dialogo = within(screen.getByRole('dialog', { name: 'Novo pasto' }));

    fireEvent.change(dialogo.getByRole('textbox', { name: 'Nome do pasto' }), { target: { value: 'Pasto 01' } });
    fireEvent.change(dialogo.getByRole('textbox', { name: /Área formada/ }), { target: { value: '10' } });
    fireEvent.click(dialogo.getByRole('button', { name: 'Cadastrar pasto' }));

    expect(
      await dialogo.findByText('Já existe um pasto “Pasto 01” nesta fazenda. Use outro nome.', {}, { timeout: 5000 }),
    ).toBeTruthy();
  });

  it(
    'D-826 · excluir selecionados inativa os pastos sem animais e eles saem da lista',
    async () => {
      abrirPastos();
      fireEvent.click((await linhaDoPasto('Pasto 02')).getByRole('checkbox', { name: 'Selecionar Pasto 02' }));
      fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionados (1)' }));

      const dialogo = within(screen.getByRole('dialog', { name: 'Excluir o pasto Pasto 02?' }));
      fireEvent.click(dialogo.getByRole('button', { name: 'Excluir pasto' }));

      await waitFor(
        () => {
          expect(screen.queryByRole('link', { name: 'Pasto 02' })).toBeNull();
        },
        { timeout: 5000 },
      );
      expect(screen.queryByRole('dialog')).toBeNull();
    },
    TEMPO_DO_FLUXO,
  );

  it(
    'D-826 · pasto com lote ativo impede a exclusão e o diálogo diz o que fazer',
    async () => {
      abrirPastos();
      fireEvent.click((await linhaDoPasto('Pasto 01')).getByRole('checkbox', { name: 'Selecionar Pasto 01' }));
      fireEvent.click((await linhaDoPasto('Pasto 02')).getByRole('checkbox', { name: 'Selecionar Pasto 02' }));
      fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionados (2)' }));

      const dialogo = within(screen.getByRole('dialog', { name: 'Excluir 2 pastos selecionados?' }));
      expect(dialogo.getByText(/^Pasto 01 tem lote com animais \(146 cab\)/)).toBeTruthy();
      fireEvent.click(dialogo.getByRole('button', { name: 'Excluir' }));

      expect(await dialogo.findByRole('alert', {}, { timeout: 5000 })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Pasto 02' })).toBeTruthy();
    },
    TEMPO_DO_FLUXO,
  );

  it('Esc fecha o diálogo sem excluir', async () => {
    abrirPastos();
    fireEvent.click((await linhaDoPasto('Pasto 02')).getByRole('checkbox', { name: 'Selecionar Pasto 02' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionados (1)' }));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('link', { name: 'Pasto 02' })).toBeTruthy();
  });
});

describe('ENG-053 · D-745 · acessibilidade da lista de pastos', () => {
  it(
    'axe não acha violação na lista nem no diálogo do novo pasto',
    async () => {
      abrirPastos();
      await linhaDoPasto('Pasto 01');
      const regras = REGRAS_DO_AXE;

      expect((await axe.run(document.body, regras)).violations.map(({ id }) => id)).toEqual([]);
      fireEvent.click(screen.getByRole('button', { name: 'Novo pasto' }));
      expect((await axe.run(document.body, regras)).violations.map(({ id }) => id)).toEqual([]);
    },
    TEMPO_DO_AXE,
  );
});
