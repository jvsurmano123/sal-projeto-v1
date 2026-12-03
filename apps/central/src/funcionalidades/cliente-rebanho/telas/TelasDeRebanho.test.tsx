import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrirTela(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

function confirmouSemGravar() {
  expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)').getAttribute('role')).toBe('status');
}

describe('T-210 a T-216 · telas da aba Rebanho com dados de exemplo', () => {
  it('T-210 · lotes: soma o rebanho e o filtro por retiro recalcula o contador da tabela', async () => {
    await abrirTela('lotes', 'Rebanho');
    expect(screen.getAllByText('4.210').length).toBeGreaterThan(0);
    expect(screen.getAllByText('≈ 3.390').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Retiro'), { target: { value: 'Mata' } });

    expect(screen.getByText('5 lotes · 1.512 cab')).toBeTruthy();
    const tabela = screen.getByRole('table', { name: 'Lotes' });
    expect(within(tabela).getByText('Total')).toBeTruthy();
    expect(within(tabela).getByRole('link', { name: 'Garrotes Mata' }).getAttribute('href')).toBe(`${BASE}/lotes/L-07`);
  });

  it('T-210 · o menu de ações do lote abre o diálogo de encerrar e avisa que nada foi gravado', async () => {
    await abrirTela('lotes', 'Rebanho');

    fireEvent.click(
      within(screen.getByRole('table', { name: 'Lotes' })).getByRole('button', { name: 'Mais ações do lote L-07' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar lote' }));
    const confirmar = screen.getByRole('button', { name: 'Zerar e encerrar' });
    expect(confirmar).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('checkbox', { name: /Zerar 186 cabeças e encerrar/ }));
    fireEvent.click(confirmar);

    confirmouSemGravar();
  });

  it('T-211 · detalhe do lote mostra composição com total e abre o encerramento', async () => {
    abrirComoPapel('consultor', `${BASE}/lotes/L-08`);
    expect(await screen.findByRole('heading', { level: 2, name: 'L-08 · Vacas paridas Mata' })).toBeTruthy();
    expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
    expect(screen.getByText('≈ 512 UA')).toBeTruthy();
    const composicao = screen.getByRole('table', { name: 'Composição do lote' });
    expect(within(composicao).getAllByRole('row')).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: 'Encerrar lote' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Encerrar o lote L-08?' })).toBeTruthy();
  });

  it('T-212 · projeção: editar uma célula soma uma alteração e refaz o total do mês', async () => {
    await abrirTela('projecao-de-rebanho', 'Projeção de rebanho · 2027');
    expect(screen.getByText('Rascunho · 3 alterações')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '466' }));
    const campo = screen.getByLabelText('Novilha · mês 1');
    fireEvent.change(campo, { target: { value: '500' } });
    fireEvent.blur(campo);

    expect(screen.getByText('Rascunho · 4 alterações')).toBeTruthy();
    expect(screen.getByText('4.244')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v3' }));
    confirmouSemGravar();
  });

  it('T-213 · lotes encerrados: reabrir pede confirmação com a contagem dupla', async () => {
    await abrirTela('lotes-encerrados', 'Rebanho');

    fireEvent.click(screen.getByRole('button', { name: 'Reabrir L-02' }));
    expect(screen.getByText(/passam a contar duas vezes no rebanho/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir com 38 cabeças' }));

    confirmouSemGravar();
  });

  it('T-214 · cadastro em massa: nome repetido bloqueia e corrigir libera o cadastro', async () => {
    await abrirTela('lotes-em-massa', 'Cadastro de lotes em massa');
    const cadastrar = screen.getByRole('button', { name: 'Cadastrar 3 lotes · corrija o erro' });
    expect(cadastrar).toHaveProperty('disabled', true);
    expect(screen.getByText('Nome já usado em outro lote ativo (L-11).')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Nome do lote, linha 2'), { target: { value: 'Novilhas nova' } });

    const liberado = screen.getByRole('button', { name: 'Cadastrar 3 lotes' });
    expect(liberado).toHaveProperty('disabled', false);
    fireEvent.click(liberado);
    confirmouSemGravar();
  });

  it('T-215 · históricos: o chip de mortes esconde os outros tipos de evento', async () => {
    await abrirTela('historicos-do-rebanho', 'Rebanho');
    const novembro = screen.getByRole('table', { name: 'Eventos de novembro 2026' });
    expect(within(novembro).getByText('L-07 · Garrotes Mata')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Mortes · 21' }));

    expect(within(novembro).queryByText('L-07 · Garrotes Mata')).toBeNull();
    expect(within(novembro).getByText('L-12 · Bois magros')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar evento de 28/11' }));
    confirmouSemGravar();
  });

  it('T-216 · compras e vendas: indicadores saem dos eventos e registrar abre o diálogo', async () => {
    await abrirTela('compras-e-vendas', 'Rebanho');
    expect(screen.getByText('660')).toBeTruthy();
    expect(screen.getByText('1.068')).toBeTruthy();
    expect(screen.getByText('R$ 3.180')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '+ Registrar compra ou venda' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    confirmouSemGravar();
  });
});
