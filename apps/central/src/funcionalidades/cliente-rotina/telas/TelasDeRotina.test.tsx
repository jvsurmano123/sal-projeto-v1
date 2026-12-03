import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-260 · visitas', () => {
  it('lista as visitas e exige o assunto para agendar', async () => {
    await abrir('visitas', 'Visitas e relatórios');
    expect(screen.getByText('Rascunho · falta entregar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Nova visita' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Informe o assunto' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Assunto da visita'), { target: { value: 'Revisar o PAN' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Agendar visita' }));
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
  });
});

describe('T-261 · ações', () => {
  it('filtra por situação, conclui e mostra o vazio do filtro', async () => {
    await abrir('acoes', 'Ações do cliente');
    expect(screen.getByText('12 concluídas este ano')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Atrasadas · 1' }));
    const lista = screen.getByRole('list', { name: 'Ações' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Concluir Trocar boia/ }));
    expect(screen.getByText('Nenhuma ação nesta situação.')).toBeTruthy();
    expect(screen.getByText('13 concluídas este ano')).toBeTruthy();
  });
});

describe('T-262 · alertas', () => {
  it('dispensa com motivo e leva às telas de destino por link', async () => {
    await abrir('alertas', 'Alertas do cliente');
    expect(screen.getByText('3 alertas ativos')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir estoque' }).getAttribute('href')).toBe(`${BASE}/saldos`);
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar com motivo · AL-01' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Escreva o motivo' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Motivo (fica no histórico)'), {
      target: { value: 'Lote vendido' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Dispensar' }));
    expect(screen.getByText('2 alertas ativos')).toBeTruthy();
  });
});

describe('T-263 · revisões', () => {
  it('só libera a decisão do conflito com motivo e tira o item da fila', async () => {
    await abrir('revisoes', 'Revisões de sincronização');
    const painel = screen.getByRole('region', { name: 'Comparação do conflito' });
    const aceitar = within(painel).getByRole('button', { name: 'Aceitar os 9 do aparelho' });
    expect(aceitar.hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(painel).getByLabelText('Motivo da decisão (fica no histórico)'), {
      target: { value: 'Confirmei por telefone' },
    });
    expect(aceitar.hasAttribute('disabled')).toBe(false);
    fireEvent.click(aceitar);
    expect(screen.getByText('Resolvidas nos últimos 30 dias: 10')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Comparação do conflito' })).toBeNull();
  });

  it('permite decidir um conflito sem comparação e leva o aviso de estoque ao saldo', async () => {
    await abrir('revisoes', 'Revisões de sincronização');
    fireEvent.click(screen.getByRole('button', { name: /Não registrada · Batida/ }));
    expect(screen.getByRole('link', { name: 'Entrada de estoque' }).getAttribute('href')).toBe(`${BASE}/saldos`);
    fireEvent.click(screen.getByRole('button', { name: /Conflito · Morte/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Manter os dois' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Motivo (fica no histórico)'), {
      target: { value: 'Eram duas mortes' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Manter os dois' }));
    expect(screen.getByText('Resolvidas nos últimos 30 dias: 10')).toBeTruthy();
  });
});

describe('T-264 · sugestões', () => {
  it('aceita, pede motivo para "Está certo" e abre o histórico em "Ver os dois"', async () => {
    await abrir('sugestoes', 'Sugestões de correção');
    expect(screen.getByRole('link', { name: 'Ver os dois' }).getAttribute('href')).toBe(`${BASE}/distribuicoes`);
    fireEvent.click(screen.getByRole('button', { name: 'Está certo · S-2' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Escreva o motivo' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar sugestão' }));
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
    expect(screen.queryByText(/Pesagem do Lote 05/)).toBeNull();
  });
});

describe('T-265 · histórico de distribuições', () => {
  it('resume, filtra por retiro, seleciona lançamentos e exporta', async () => {
    await abrir('distribuicoes', 'Histórico de distribuições');
    expect(screen.getByText(/total de 85\.380 kg movimentados/)).toBeTruthy();
    expect(screen.getByText('38')).toBeTruthy();
    expect(screen.getByText(/3 sem distribuição: Pasto 22, Brejão, Capão Seco/)).toBeTruthy();
    const tabela = screen.getByRole('table', { name: 'Distribuições' });
    expect(within(tabela).getAllByRole('row')).toHaveLength(7);

    fireEvent.change(screen.getByLabelText('Retiro'), { target: { value: 'Retiro Novo' } });
    expect(within(tabela).getAllByRole('row')).toHaveLength(3);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar Pasto 12 · 30/11 06:41' }));
    expect(screen.getByText('1 selecionado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir lançamentos' }));
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
    expect(screen.queryByText('1 selecionado')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Planilha (XLSX)' }));
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
  });
});
