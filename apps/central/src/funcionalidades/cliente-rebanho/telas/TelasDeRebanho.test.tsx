import type { LoteDaTelaDeRebanho } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const BASE = '/fazendas/fazenda-exemplo';

const LOTE_SEMEADO: LoteDaTelaDeRebanho = {
  id: 'L-01',
  nome: 'Lote 01',
  retiro: 'Sede',
  pasto: 'P1',
  composicao: 'Vaca',
  categoria: 'Vaca',
  criadoEm: '2026-12-01',
  cabecas: 10,
  ua: 10,
  uaEstimada: 'nao',
  pesoKg: null,
  pesagemEm: null,
  suplemento: null,
  metaGramas: null,
  situacao: 'enviado',
};

function paginaComLote() {
  return {
    ...paginaDoClienteDeExemplo,
    rebanho: {
      ...paginaDoClienteDeExemplo.rebanho,
      lotes: () =>
        Promise.resolve(
          sucesso({
            origem: 'real' as const,
            conteudo: {
              retiros: ['Sede'],
              categorias: ['Vaca'],
              encerrados: 0,
              consumoTotalKgDia: 0,
              lotes: [LOTE_SEMEADO],
            },
          }),
        ),
    },
  };
}

function paginaComDetalheDoLote() {
  return {
    ...paginaDoClienteDeExemplo,
    rebanho: {
      ...paginaDoClienteDeExemplo.rebanho,
      detalhesDeLote: () =>
        Promise.resolve(
          sucesso({
            origem: 'real' as const,
            conteudo: {
              lotes: [LOTE_SEMEADO],
              detalhes: [
                {
                  loteId: 'L-01',
                  descricao: 'Sede · P1',
                  indicadores: [],
                  composicao: [],
                  naoClassificadas: 0,
                  aviso: null,
                  cochos: [],
                  gmd: [],
                  linhaDoTempo: [],
                },
              ],
            },
          }),
        ),
    },
  };
}

function paginaComOperacao() {
  return {
    ...paginaDoClienteDeExemplo,
    rebanho: {
      ...paginaDoClienteDeExemplo.rebanho,
      comprasEVendas: () =>
        Promise.resolve(
          sucesso({
            origem: 'real' as const,
            conteudo: {
              podeVerReais: 'sim' as const,
              periodos: [{ ano: '2026', rotulo: '2026' }],
              meses: ['2026-10'],
              operacoes: [
                {
                  id: 'o1',
                  data: '05/10/2026',
                  ano: '2026',
                  mes: '2026-10',
                  tipo: 'Compra' as const,
                  lote: 'Garrotes',
                  cabecas: 120,
                  pesoMedioKg: 210,
                  precoArroba: 320,
                  precoPorAnimal: 2240,
                  frete: null,
                  comissao: null,
                  documento: 'GTA 123',
                  aprovada: 'sim' as const,
                },
              ],
            },
          }),
        ),
    },
  };
}

function avisoDaFazenda(acao: string) {
  const aviso = screen.getByRole('complementary', { name: 'Onde lançar' });
  expect(aviso.textContent).toContain('Lançado pela fazenda');
  expect(aviso.textContent).toContain(acao);
  expect(aviso.textContent).toContain('lançados pela fazenda, no campo ou no app da fazenda');
  return aviso;
}

async function abrirTela(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(screen.queryByText('Dados de exemplo')).toBeNull();
}

describe('T-210 a T-216 · telas da aba Rebanho contra o estado real, sem gravação simulada', () => {
  it('T-210 · lotes sem cadastro mostra o vazio real e diz que a fazenda lança lote e nascimento', async () => {
    await abrirTela('lotes', 'Rebanho');
    expect(await screen.findByText('Nenhum lote com esses filtros.')).toBeTruthy();
    expect(avisoDaFazenda('Novo lote, nascimento e cadastro em massa não são feitos por esta tela.')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Registrar nascimento' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Novo lote' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar Excel' })).toBeNull();
  });

  it('T-210 · com um lote na lista, as ações simuladas por linha e por lote não voltam', async () => {
    abrirComoPapel('consultor', `${BASE}/lotes`, { flags: CENTRAL_COMPLETA, paginaDoCliente: paginaComLote() });
    expect(await screen.findByRole('link', { name: 'Lote 01' })).toBeTruthy();
    expect(avisoDaFazenda('Novo lote, nascimento e cadastro em massa não são feitos por esta tela.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Mais ações do lote L-01/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Registrar nascimento' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Novo lote' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar Excel' })).toBeNull();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-211 · detalhe de lote inexistente mostra o vazio real', async () => {
    abrirComoPapel('consultor', `${BASE}/lotes/L-08`);
    expect(await screen.findByText('Lote L-08 não encontrado ou já encerrado.')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-211 · detalhe de lote real mostra os dados e diz que a fazenda edita e encerra', async () => {
    abrirComoPapel('consultor', `${BASE}/lotes/L-01`, {
      flags: CENTRAL_COMPLETA,
      paginaDoCliente: paginaComDetalheDoLote(),
    });
    expect(await screen.findByRole('heading', { name: 'L-01 · Lote 01' })).toBeTruthy();
    expect(avisoDaFazenda('Editar, encerrar, transferir, registrar morte e lançar pesagem')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: /Editar|Encerrar/ })).toBeNull();
  });

  it('T-212 · projeção sem PAN publicado mostra o vazio real', async () => {
    abrirComoPapel('consultor', `${BASE}/projecao-de-rebanho`);
    expect(await screen.findByRole('heading', { level: 2, name: 'Ainda não há projeção para projetar' })).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-213 · lotes encerrados sem registro diz que a fazenda reabre, sem reabrir simulado', async () => {
    await abrirTela('lotes-encerrados', 'Rebanho');
    expect(await screen.findByText('Nenhum lote encerrado.')).toBeTruthy();
    expect(avisoDaFazenda('Reabrir um lote encerrado não é feito por esta tela.')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: /Reabrir/ })).toBeNull();
  });

  it('T-214 · cadastro em massa explica que a fazenda lança, sem gravação simulada', async () => {
    await abrirTela('lotes-em-massa', 'Cadastro de lotes em massa');
    expect(avisoDaFazenda('O cadastro de lotes em massa não é feito por esta tela.')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: /Cadastrar/ })).toBeNull();
  });

  it('T-215 · históricos sem eventos não oferece reverter e a exportação real fica bloqueada sem linhas', async () => {
    await abrirTela('historicos-do-rebanho', 'Rebanho');
    expect(await screen.findByText('sem eventos')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: /Reverter|Aceitar|Descartar/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Exportar planilha' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-216 · compras e vendas sem operações diz que a fazenda registra, sem registro simulado', async () => {
    await abrirTela('compras-e-vendas', 'Rebanho');
    expect(await screen.findByText('Nenhuma compra ou venda no período.')).toBeTruthy();
    expect(avisoDaFazenda('Registrar compra ou venda não é feito por esta tela.')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: /Registrar compra ou venda/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Exportar planilha' }).hasAttribute('disabled')).toBe(true);
  });

  it('E16 · compras e vendas com uma operação real libera a exportação em planilha', async () => {
    abrirComoPapel('consultor', `${BASE}/compras-e-vendas`, {
      flags: CENTRAL_COMPLETA,
      paginaDoCliente: paginaComOperacao(),
    });
    expect(await screen.findByText('GTA 123')).toBeTruthy();
    expect(avisoDaFazenda('Registrar compra ou venda não é feito por esta tela.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Exportar planilha' }).hasAttribute('disabled')).toBe(false);
  });
});
