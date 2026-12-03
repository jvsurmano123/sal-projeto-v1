import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-280 · estrutura', () => {
  it('mostra retiros e pastos, filtra por retiro e avisa o impacto de excluir', async () => {
    await abrir('estrutura', 'Estrutura da fazenda');
    expect(within(screen.getByRole('table', { name: 'Retiros' })).getAllByRole('row')).toHaveLength(5);
    expect(screen.getByText('≈ 62,0')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retiro Novo' }));
    expect(screen.getByText('Nenhum pasto neste retiro.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir Sede' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByText(/18 pastos, 3 currais, 26 cochos e 1 pluviômetros/)).toBeTruthy();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Excluir retiro' }));
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
  });

  it('exige o nome do retiro', async () => {
    await abrir('estrutura', 'Estrutura da fazenda');
    fireEvent.click(screen.getByRole('button', { name: '+ Novo retiro' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar retiro' }));
    expect(within(dialogo).getByText('Dê um nome ao retiro.')).toBeTruthy();
  });
});

describe('T-282 · contrato', () => {
  it('mostra vigência e escopo, sem nenhum valor em reais', async () => {
    await abrir('contrato', 'Contrato');
    expect(screen.getByText('01/03/2026 a 28/02/2027')).toBeTruthy();
    expect(screen.getByText('9 de 12')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Escopo' })).getAllByRole('listitem')).toHaveLength(5);
    expect(document.body.textContent).not.toContain('R$');
  });
});

describe('T-283 · importar pastos', () => {
  it('leva do arquivo à prévia e só confirma com pastos selecionados', async () => {
    await abrir('importar-pastos', 'Importar pastos');
    fireEvent.click(screen.getByRole('button', { name: 'Escolher arquivo' }));
    expect(screen.getByText(/5 polígonos detectados/)).toBeTruthy();
    expect(screen.getByRole('img', { name: /5 de 5 polígonos selecionados/ })).toBeTruthy();

    for (const caixa of screen.getAllByRole('checkbox')) fireEvent.click(caixa);
    expect(screen.getByRole('button', { name: 'Selecione ao menos um polígono' }).hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: /Importar Pasto 31/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Importar 1 pastos' }));
    expect(screen.getByText('3 · Importação concluída')).toBeTruthy();
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
  });
});

describe('T-284 · configurações da fazenda', () => {
  it('valida o peso do saco e simula o salvamento', async () => {
    await abrir('configuracoes', 'Configurações da fazenda');
    const peso = screen.getByLabelText('Peso padrão do saco');
    fireEvent.change(peso, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    expect(screen.getByText('Informe o peso do saco em kg (maior que zero).')).toBeTruthy();

    fireEvent.change(peso, { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)')).toBeTruthy();
  });

  it('adiciona e exclui raças sem repetir', async () => {
    await abrir('configuracoes', 'Configurações da fazenda');
    fireEvent.change(screen.getByLabelText('Nova raça'), { target: { value: 'nelore' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar raça' }));
    expect(screen.getByText('Esta raça já está na lista.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Nova raça'), { target: { value: 'Brahman' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar raça' }));
    expect(within(screen.getByRole('list', { name: 'Raças' })).getAllByRole('listitem')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir raça Senepol' }));
    expect(within(screen.getByRole('list', { name: 'Raças' })).getAllByRole('listitem')).toHaveLength(3);
  });
});
