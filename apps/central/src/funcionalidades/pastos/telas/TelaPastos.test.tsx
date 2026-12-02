import type { LeitorDeVinculosNaFazenda } from '@central/aplicacao';
import { criarPastagemEditavelEmMemoria, criarPastosDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
