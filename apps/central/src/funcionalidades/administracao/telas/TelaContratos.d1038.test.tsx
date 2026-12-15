import type { Contrato, UsuarioParaAutorizar } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const CONTRATO: Contrato = {
  id: 'contrato-1',
  clienteId: 'cliente-exemplo',
  versao: 1,
  inicio: '2026-01-15',
  fim: '2027-01-14',
  renovacao: 'manual',
  fazendas: [{ fazendaId: 'fazenda-exemplo', frequencia: 'mensal' }],
  mensalidade: 9800,
  situacao: 'vigente',
};

const GESTOR: UsuarioParaAutorizar = {
  id: 'gestor',
  equipeMaxima: ['gestor'],
  vinculos: [{ papel: 'gestor_regiao', fazendaId: 'fazenda-exemplo' }],
};

const DIRETORA: UsuarioParaAutorizar = {
  id: 'diretora',
  equipeMaxima: ['diretoria'],
  vinculos: [{ papel: 'diretoria', fazendaId: 'fazenda-exemplo' }],
};

function abrir(papel: 'gestor' | 'diretoria', contratos: ReadonlyArray<Contrato>) {
  abrirComoPapel(papel, '/gestao/contratos', {
    flags: CENTRAL_COMPLETA,
    gestao: { autor: papel === 'gestor' ? GESTOR : DIRETORA, contratos },
  });
}

async function criarContrato(mensalidade?: string) {
  await screen.findByText('0 contratos');
  fireEvent.click(screen.getByRole('button', { name: 'Novo contrato' }));
  const salvar = await screen.findByRole('button', { name: 'Salvar contrato' });
  if (mensalidade === undefined) {
    expect(screen.queryByLabelText('Mensalidade (R$)')).toBeNull();
  } else {
    fireEvent.change(screen.getByLabelText('Mensalidade (R$)'), { target: { value: mensalidade } });
  }
  fireEvent.click(screen.getByLabelText('Fazenda Exemplo'));
  fireEvent.click(salvar);
  await waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Salvar contrato' })).toBeNull();
  });
}

async function abrirRenovacao() {
  fireEvent.click(await screen.findByRole('button', { name: /Vence em 43 dias/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Registrar renovação' }));
  return screen.findByRole('dialog', { name: 'Renovar contrato' });
}

async function renovar(gaveta: HTMLElement) {
  fireEvent.click(within(gaveta).getByRole('button', { name: 'Registrar renovação' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name: 'Renovar contrato' })).toBeNull();
  });
}

describe('D-1038 · a mensalidade do contrato é só da diretoria', () => {
  it('o gestor não vê valor, soma, reajuste nem histórico do valor', async () => {
    abrir('gestor', [CONTRATO]);
    expect(await screen.findByText('Vence em 43 dias')).toBeTruthy();
    expect(screen.queryByText('Mensalidades')).toBeNull();
    expect(screen.queryAllByText(/9\.800,00/)).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /Vence em 43 dias/ }));
    await screen.findByRole('region', { name: 'PDF assinado' });
    expect(screen.queryByText('Mensalidade vigente')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reajustar valor' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Histórico do valor' })).toBeNull();
  });

  it('o gestor cria o contrato sem o campo de mensalidade e o pedido passa sem valor', async () => {
    abrir('gestor', []);
    await criarContrato();
    expect(await screen.findByText('1 contrato')).toBeTruthy();
  });

  it('o gestor renova sem "Nova mensalidade" e o pedido passa sem valor', async () => {
    abrir('gestor', [CONTRATO]);
    const gaveta = await abrirRenovacao();
    expect(within(gaveta).queryByLabelText('Nova mensalidade (R$)')).toBeNull();
    await renovar(gaveta);
  });

  it('a diretoria vê o valor e renova com nova mensalidade', async () => {
    abrir('diretoria', [CONTRATO]);
    expect(await screen.findByText('Mensalidades')).toBeTruthy();
    expect(screen.getAllByText(/9\.800,00/).length).toBeGreaterThan(0);
    const gaveta = await abrirRenovacao();
    fireEvent.change(within(gaveta).getByLabelText('Nova mensalidade (R$)'), { target: { value: '10200' } });
    await renovar(gaveta);
    expect((await screen.findAllByText(/10\.200,00/)).length).toBeGreaterThan(0);
  });

  it('a diretoria cria o contrato com a mensalidade preenchida', async () => {
    abrir('diretoria', []);
    await criarContrato('7500');
    expect((await screen.findAllByText(/7\.500,00/)).length).toBeGreaterThan(0);
  });
});
