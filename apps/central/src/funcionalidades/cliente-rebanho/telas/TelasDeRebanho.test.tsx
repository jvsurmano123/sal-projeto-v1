import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrirTela(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(screen.queryByText('Dados de exemplo')).toBeNull();
}

describe('T-210 a T-216 · telas da aba Rebanho contra o estado real', () => {
  it('T-210 · lotes sem cadastro mostra o vazio real', async () => {
    await abrirTela('lotes', 'Rebanho');
    expect(await screen.findByText('Nenhum lote com esses filtros.')).toBeTruthy();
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

  it('T-213 · lotes encerrados sem registro mostra o vazio real', async () => {
    await abrirTela('lotes-encerrados', 'Rebanho');
    expect(await screen.findByText('Nenhum lote encerrado.')).toBeTruthy();
  });

  it('T-214 · cadastro em massa abre com as referências vazias do banco', async () => {
    await abrirTela('lotes-em-massa', 'Cadastro de lotes em massa');
    expect(await screen.findByRole('button', { name: /Cadastrar/ })).toBeTruthy();
  });

  it('T-215 · históricos sem eventos mostra o período vazio', async () => {
    await abrirTela('historicos-do-rebanho', 'Rebanho');
    expect(await screen.findByText('sem eventos')).toBeTruthy();
  });

  it('T-216 · compras e vendas sem operações mostra o vazio real', async () => {
    await abrirTela('compras-e-vendas', 'Rebanho');
    expect(await screen.findByText('Nenhuma compra ou venda no período.')).toBeTruthy();
  });
});
