import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrirTela(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(screen.queryByText('Dados de exemplo')).toBeNull();
}

describe('T-210 a T-216 · telas da aba Rebanho contra o estado real, sem gravação simulada', () => {
  it('T-210 · lotes sem cadastro mostra o vazio real e não oferece gravação simulada', async () => {
    await abrirTela('lotes', 'Rebanho');
    expect(await screen.findByText('Nenhum lote com esses filtros.')).toBeTruthy();
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Registrar nascimento' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Novo lote' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar Excel' })).toBeNull();
  });

  it('T-211 · detalhe de lote inexistente mostra o vazio real', async () => {
    abrirComoPapel('consultor', `${BASE}/lotes/L-08`);
    expect(await screen.findByText('Lote L-08 não encontrado ou já encerrado.')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-212 · projeção sem PAN publicado mostra o vazio real', async () => {
    abrirComoPapel('consultor', `${BASE}/projecao-de-rebanho`);
    expect(await screen.findByRole('heading', { level: 2, name: 'Ainda não há projeção para projetar' })).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-213 · lotes encerrados sem registro não oferece reabrir simulado', async () => {
    await abrirTela('lotes-encerrados', 'Rebanho');
    expect(await screen.findByText('Nenhum lote encerrado.')).toBeTruthy();
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reabrir/ })).toBeNull();
  });

  it('T-214 · cadastro em massa mostra Indisponível em vez da gravação simulada', async () => {
    await abrirTela('lotes-em-massa', 'Cadastro de lotes em massa');
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Cadastrar/ })).toBeNull();
  });

  it('T-215 · históricos sem eventos não oferece reverter nem exportar simulados', async () => {
    await abrirTela('historicos-do-rebanho', 'Rebanho');
    expect(await screen.findByText('sem eventos')).toBeTruthy();
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Exportar Excel' })).toBeNull();
  });

  it('T-216 · compras e vendas sem operações não oferece registrar simulado', async () => {
    await abrirTela('compras-e-vendas', 'Rebanho');
    expect(await screen.findByText('Nenhuma compra ou venda no período.')).toBeTruthy();
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Registrar compra ou venda/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar Excel' })).toBeNull();
  });
});
