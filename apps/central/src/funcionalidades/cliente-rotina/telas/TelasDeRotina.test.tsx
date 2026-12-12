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
  it('lista as visitas e abre o formulário de agendamento', async () => {
    await abrir('visitas', 'Visitas e relatórios');
    expect(screen.getByText('Rascunho · falta entregar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Nova visita' }));
    expect(await screen.findByRole('heading', { name: 'Nova visita' })).toBeTruthy();
    expect(screen.getByLabelText('Objetivo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Agendar visita' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('T-261 · ações', () => {
  it('filtra por situação e mostra o vazio do filtro', async () => {
    await abrir('acoes', 'Ações do cliente');
    expect(screen.getByText('12 concluídas este ano')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Atrasadas · 1' }));
    const lista = screen.getByRole('list', { name: 'Ações' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Concluir Trocar boia/ })).toBeTruthy();
  });
});

describe('T-262 · alertas', () => {
  it('dispensa com motivo e leva às telas de destino por link', async () => {
    await abrir('alertas', 'Alertas do cliente');
    expect(screen.getByText('3 alertas ativos')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir estoque' }).getAttribute('href')).toBe(`${BASE}/saldos`);
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar com motivo · AL-01' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Dispensar' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Motivo (fica no histórico)'), {
      target: { value: 'Lote vendido' },
    });
    expect(within(dialogo).getByRole('button', { name: 'Dispensar' }).hasAttribute('disabled')).toBe(false);
  });
});

describe('T-263 · revisões', () => {
  it('só libera a decisão do conflito com motivo', async () => {
    await abrir('revisoes', 'Revisões de sincronização');
    const painel = screen.getByRole('region', { name: 'Comparação do conflito' });
    const aceitar = within(painel).getByRole('button', { name: 'Aceitar os 9 do aparelho' });
    expect(aceitar.hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(painel).getByLabelText('Motivo da decisão (fica no histórico)'), {
      target: { value: 'Confirmei por telefone' },
    });
    expect(aceitar.hasAttribute('disabled')).toBe(false);
  });

  it('D-206 · ajustar pede os sacos corretos e o motivo', async () => {
    await abrir('revisoes', 'Revisões de sincronização');
    const painel = screen.getByRole('region', { name: 'Comparação do conflito' });
    fireEvent.click(within(painel).getByRole('button', { name: 'Ajustar valor…' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Sacos corretos'), { target: { value: '7' } });
    expect(within(dialogo).getByRole('button', { name: 'Escreva o motivo' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Motivo do ajuste (fica no histórico)'), {
      target: { value: 'Contei de novo no cocho' },
    });
    expect(within(dialogo).getByRole('button', { name: 'Ajustar e aceitar' }).hasAttribute('disabled')).toBe(false);
  });

  it('permite escolher um conflito sem comparação e leva o aviso de estoque ao saldo', async () => {
    await abrir('revisoes', 'Revisões de sincronização');
    fireEvent.click(screen.getByRole('button', { name: /Não registrada · Batida/ }));
    expect(screen.getByRole('link', { name: 'Entrada de estoque' }).getAttribute('href')).toBe(`${BASE}/saldos`);
    fireEvent.click(screen.getByRole('button', { name: /Conflito · Morte/ }));
    expect(screen.getByRole('button', { name: 'Manter os dois' })).toBeTruthy();
  });
});

describe('T-264 · D-1029 · sugestões do consultor', () => {
  it('descartar a marca pede motivo e o histórico abre em "Ver os dois"', async () => {
    await abrir('sugestoes', 'Sugestões de correção');
    expect(screen.getByRole('link', { name: 'Ver os dois' }).getAttribute('href')).toBe(`${BASE}/distribuicoes`);
    fireEvent.click(screen.getByRole('button', { name: 'Descartar · S-2' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Escreva o motivo' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('button', { name: 'Aceitar sugestão' })).toBeNull();
  });

  it('sugerir a correção pede os sacos corretos antes de enviar à fazenda', async () => {
    await abrir('sugestoes', 'Sugestões de correção');
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir correção' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Informe os sacos' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Sacos corretos'), { target: { value: '4' } });
    expect(within(dialogo).getByRole('button', { name: 'Enviar à fazenda' }).hasAttribute('disabled')).toBe(false);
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

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar Brejinho · 29/11 07:12' }));
    expect(screen.getByText('1 selecionado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir lançamentos' }));
    expect(screen.getByText(/aguarda a função de anulação/)).toBeTruthy();
    expect(screen.queryByText('1 selecionado')).toBeNull();

    expect(screen.getByRole('button', { name: 'Planilha (XLSX)' })).toBeTruthy();
  });
});
