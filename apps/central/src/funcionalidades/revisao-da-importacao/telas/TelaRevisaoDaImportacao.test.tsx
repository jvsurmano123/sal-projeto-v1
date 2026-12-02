import type { LeitorDeVinculosNaFazenda } from '@central/aplicacao';
import { criarRevisaoDaImportacaoEmMemoria, dadosDaImportacaoDeExemplo } from '@central/aplicacao/testes';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';

const REVISAO = '/fazendas/fazenda-exemplo/revisao-da-importacao';

function abrirRevisao(cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: REVISAO,
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

function tabela(nome: string) {
  return screen.getByRole('region', { name: nome });
}

const VAQUEIRO_NA_FAZENDA: LeitorDeVinculosNaFazenda = {
  lerUsuarioNaFazenda: (usuarioId, fazendaId) =>
    Promise.resolve(
      sucesso({
        id: usuarioId,
        vinculos: [{ papel: 'usuario_fazenda', fazendaId, perfil: 'vaqueiro', retiros: [] }],
        equipeMaxima: [],
      }),
    ),
};

describe('T-285 · D-830 · spec 0004 · revisão da importação', () => {
  it('lista os lotes sem categoria e os pastos sem forrageira com o texto do app atual ao lado', async () => {
    abrirRevisao();

    expect(await screen.findByRole('heading', { level: 2, name: 'Revisão da importação' })).toBeTruthy();
    const lotes = tabela('Lotes sem categoria · 4');
    expect(within(lotes).getByText('"Lote 7"')).toBeTruthy();
    expect(within(lotes).getByText('210 cab · sem peso · fêmea · Bebedouro 2')).toBeTruthy();
    expect(within(lotes).getByText('320 cab · 340 kg · macho · Mata 2 · Proteinado P')).toBeTruthy();
    expect(within(lotes).getByText('Revisado · Renata, 01/12')).toBeTruthy();
    expect(within(lotes).getByText('Sem peso: vai usar o peso de referência (≈)')).toBeTruthy();
    expect(within(lotes).getByText('Falta categoria e sexo')).toBeTruthy();
    const pastos = tabela('Pastos sem forrageira do catálogo · 4');
    expect(within(pastos).getByText('Grota Funda · capim em branco')).toBeTruthy();
    expect(within(pastos).getByText('Cabeceira · capim "mombaça/tanzânia"')).toBeTruthy();
    expect(within(pastos).getByText('Sede · 88,4 ha · AEE 88%')).toBeTruthy();
    expect(within(pastos).getByText('Mistura: escolha a predominante')).toBeTruthy();
    expect(within(pastos).getByText('Falta a forrageira · fica fora do suporte até revisar')).toBeTruthy();
  });

  it('mostra o progresso sobre o total e o "Concluir revisão" bloqueado enquanto falta algo (D-830)', async () => {
    abrirRevisao();

    expect(await screen.findByRole('progressbar', { name: 'Lotes com categoria' })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Lotes com categoria' }).getAttribute('aria-valuenow')).toBe('28');
    expect(
      screen.getByRole('progressbar', { name: 'Pastos com forrageira do catálogo' }).getAttribute('aria-valuenow'),
    ).toBe('25');
    const concluir = screen.getByRole('button', { name: 'Concluir revisão · faltam 6' });
    expect(concluir.hasAttribute('disabled')).toBe(true);
  });

  it('regra da lotação (PR 401) · lote em pasto desconhecido aparece como aviso, fora da conta do que falta', async () => {
    abrirRevisao();

    const aviso = await screen.findByRole('region', { name: 'Lotes em pasto desconhecido' });
    expect(within(aviso).getByText(/"Lote 12" · 45 cab · 300 kg · macho · Capão Velho/)).toBeTruthy();
  });

  it('escolher a categoria grava pelo comando e tira o lote da lista do que falta', async () => {
    const { importacao } = abrirRevisao();
    const lotes = await screen.findByRole('region', { name: 'Lotes sem categoria · 4' });

    fireEvent.change(within(lotes).getByRole('combobox', { name: 'Categoria na Central de Lote 7' }), {
      target: { value: 'novilha' },
    });

    expect(await within(lotes).findByText('Revisado · você, 02/12')).toBeTruthy();
    expect(await importacao.cadastro.lerLoteParaRevisar('fazenda-exemplo', 'lote-7')).toEqual({
      ok: true,
      valor: { id: 'lote-7', categoria: 'novilha', revisaoDaImportacao: 'fechada' },
    });
    expect(screen.getByRole('button', { name: 'Concluir revisão · faltam 5' })).toBeTruthy();
    fireEvent.click(within(lotes).getByRole('button', { name: 'Só os que faltam' }));
    expect(within(lotes).queryByText('"Lote 7"')).toBeNull();
    expect(within(lotes).getByText('Mostrando 2 de 4 ·', { exact: false })).toBeTruthy();
  });

  it('o sexo escolhido limita as categorias da lista', async () => {
    abrirRevisao();
    const lotes = await screen.findByRole('region', { name: 'Lotes sem categoria · 4' });

    fireEvent.change(within(lotes).getByRole('combobox', { name: 'Sexo de Recria Barreiro' }), {
      target: { value: 'macho' },
    });

    const categorias = within(lotes).getByRole('combobox', { name: 'Categoria na Central de Recria Barreiro' });
    const opcoes = within(categorias)
      .getAllByRole('option')
      .map((opcao) => opcao.textContent);
    expect(opcoes).toContain('Garrote');
    expect(opcoes).not.toContain('Novilha');
    expect(within(lotes).getAllByText('Falta a categoria')).toHaveLength(3);
  });

  it('escolher a forrageira grava pelo comando com a AEE do app atual e tira o pasto da lista do que falta', async () => {
    abrirRevisao();
    const pastos = await screen.findByRole('region', { name: 'Pastos sem forrageira do catálogo · 4' });

    fireEvent.change(within(pastos).getByRole('combobox', { name: 'Forrageira na Central de Grota Funda' }), {
      target: { value: 'marandu' },
    });

    await waitFor(() => {
      expect(within(pastos).getAllByText('Revisado · você, 02/12')).toHaveLength(1);
    });
    expect(screen.getByRole('button', { name: 'Concluir revisão · faltam 5' })).toBeTruthy();
  });

  it('pasto sem AEE no app atual não deixa escolher a forrageira e diz o que falta', async () => {
    abrirRevisao();
    const pastos = await screen.findByRole('region', { name: 'Pastos sem forrageira do catálogo · 4' });

    const seletor = within(pastos).getByRole('combobox', { name: 'Forrageira na Central de Capim Branco' });
    expect(seletor.hasAttribute('disabled')).toBe(true);
    expect(within(pastos).getByText('Falta a AEE: ajuste no cadastro do pasto')).toBeTruthy();
  });

  it('sem sinal na gravação, a linha avisa e continua a revisar', async () => {
    const { importacao } = abrirRevisao();
    const lotes = await screen.findByRole('region', { name: 'Lotes sem categoria · 4' });
    importacao.falharAoAcessar({ codigo: 'sem_conexao' });

    fireEvent.change(within(lotes).getByRole('combobox', { name: 'Categoria na Central de Lote 7' }), {
      target: { value: 'novilha' },
    });

    expect(await within(lotes).findByText('Sem sinal: a escolha não foi gravada. Tente de novo.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Concluir revisão · faltam 6' })).toBeTruthy();
  });
});

describe('T-285 · ENG-059 · estados da revisão da importação', () => {
  it('carregando: mostra o esqueleto enquanto lê', async () => {
    abrirRevisao();

    const espera = await screen.findByText('Abrindo a revisão da importação…');
    expect(espera.closest('[aria-busy="true"]')).toBeTruthy();
  });

  it('sem sinal: diz que precisa de internet e oferece tentar de novo', async () => {
    const importacao = criarRevisaoDaImportacaoEmMemoria(dadosDaImportacaoDeExemplo('fazenda-exemplo'));
    importacao.falharAoAcessar({ codigo: 'sem_conexao' });
    abrirRevisao({ importacao });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('erro do servidor: diz o que aconteceu e oferece tentar de novo', async () => {
    const importacao = criarRevisaoDaImportacaoEmMemoria(dadosDaImportacaoDeExemplo('fazenda-exemplo'));
    importacao.falharAoAcessar({ codigo: 'falha_no_servidor' });
    abrirRevisao({ importacao });

    expect(await screen.findByText('O servidor não respondeu')).toBeTruthy();
  });

  it('vazio: fazenda que não veio do app atual não tem nada para revisar', async () => {
    const importacao = criarRevisaoDaImportacaoEmMemoria(dadosDaImportacaoDeExemplo('outra-fazenda'));
    abrirRevisao({ importacao });

    expect(await screen.findByRole('heading', { name: 'Nada para revisar' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar aos pastos' }).getAttribute('href')).toBe(
      '/fazendas/fazenda-exemplo/pastos',
    );
  });

  it('D-714 · sem permissão: quem não corrige a categoria não vê a revisão', async () => {
    abrirRevisao({ vinculos: VAQUEIRO_NA_FAZENDA });

    expect(await screen.findByRole('heading', { name: 'Você não revisa a importação desta fazenda' })).toBeTruthy();
  });
});

describe('T-285 · contador de pendências da importação na página da fazenda', () => {
  it('a página da fazenda mostra quanto falta e leva à revisão', async () => {
    abrirRevisao({ caminho: '/fazendas/fazenda-exemplo/pastos' });

    const contador = await screen.findByText('Revisão da importação · faltam 6 itens');
    expect(contador).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Revisar' }).getAttribute('href')).toBe(REVISAO);
  });

  it('o contador some quando a revisão zera', async () => {
    const importacao = criarRevisaoDaImportacaoEmMemoria({
      ...dadosDaImportacaoDeExemplo('fazenda-exemplo'),
      lotes: [],
      pastos: [],
    });
    abrirRevisao({ caminho: '/fazendas/fazenda-exemplo/pastos', importacao });

    expect(await screen.findByRole('heading', { level: 2, name: 'Pastos' })).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByText(/Revisão da importação · faltam/)).toBeNull();
    });
  });

  it('ao zerar pela revisão, Concluir revisão fica liberado e o contador some ao voltar às abas', async () => {
    const importacao = criarRevisaoDaImportacaoEmMemoria({
      ...dadosDaImportacaoDeExemplo('fazenda-exemplo'),
      lotes: dadosDaImportacaoDeExemplo('fazenda-exemplo').lotes.filter((lote) => lote.loteId === 'lote-7'),
      pastos: [],
    });
    const { roteador } = abrirRevisao({ importacao });
    const lotes = await screen.findByRole('region', { name: 'Lotes sem categoria · 1' });

    fireEvent.change(within(lotes).getByRole('combobox', { name: 'Categoria na Central de Lote 7' }), {
      target: { value: 'novilha' },
    });

    expect(await screen.findByRole('button', { name: 'Concluir revisão' })).toBeTruthy();
    await roteador.navigate('/fazendas/fazenda-exemplo/pastos');
    expect(await screen.findByRole('heading', { level: 2, name: 'Pastos' })).toBeTruthy();
    expect(screen.queryByText(/Revisão da importação · faltam/)).toBeNull();
  });
});

describe('T-285 · D-830 · concluir a revisão da importação', () => {
  function revisaoSemPendencia() {
    return criarRevisaoDaImportacaoEmMemoria({
      ...dadosDaImportacaoDeExemplo('fazenda-exemplo'),
      lotes: [],
      pastos: [],
    });
  }

  it('com tudo revisado, Concluir revisão registra quem concluiu e mostra o selo', async () => {
    const importacao = revisaoSemPendencia();
    abrirRevisao({ importacao });

    fireEvent.click(await screen.findByRole('button', { name: 'Concluir revisão' }));

    expect(await screen.findByText('Revisão concluída · você, 02/12')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Concluir revisão/ })).toBeNull();
    const lida = await importacao.revisao.lerRevisaoDaImportacao('fazenda-exemplo');
    expect(lida.ok && lida.valor?.conclusao?.revisorNome).toBe('você');
  });

  it('com pendências, o botão continua bloqueado com quantos faltam', async () => {
    abrirRevisao();

    const bloqueado = await screen.findByRole('button', { name: 'Concluir revisão · faltam 6' });

    expect(bloqueado.hasAttribute('disabled')).toBe(true);
  });

  it('sem sinal ao concluir, diz que não concluiu e deixa tentar de novo', async () => {
    const importacao = revisaoSemPendencia();
    abrirRevisao({ importacao });
    const concluir = await screen.findByRole('button', { name: 'Concluir revisão' });
    importacao.falharAoAcessar({ codigo: 'sem_conexao' });

    fireEvent.click(concluir);

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Sem sinal: a revisão não foi concluída. Tente de novo.',
    );
    expect(screen.getByRole('button', { name: 'Concluir revisão' })).toBeTruthy();
  });
});
