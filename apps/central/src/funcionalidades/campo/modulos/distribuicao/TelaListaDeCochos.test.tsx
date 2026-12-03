import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const LISTA = `/campo/${I.fazenda}/distribuicao`;

describe('T-510 · lista de cochos do retiro', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('capataz com um retiro cai direto nos cochos dele, com instrução em sacos', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    expect(await screen.findByText('Cocho do Buriti')).toBeTruthy();
    expect(screen.getByText('Retiro Norte · qui 03/12', { exact: false })).toBeTruthy();
    expect(screen.getByText('1', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('Lote Garrotes · 100 cab')).toBeTruthy();
    expect(screen.getByText('PAN: 100 g/cab/dia')).toBeTruthy();
  });

  it('capataz só vê o retiro dele: o outro retiro nem aparece para trocar', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroSul] });
    expect(await screen.findByText('Nenhum cocho para hoje neste retiro')).toBeTruthy();
    expect(screen.queryByText('Cocho do Buriti')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Trocar de retiro' })).toBeNull();
  });

  it('capataz sem retiro vê o aviso em vez da lista', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [] });
    expect(await screen.findByText('Você ainda não tem retiro')).toBeTruthy();
  });

  it('admin escolhe o retiro, confirma e vê os cochos dele', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'admin' });
    expect(await screen.findByText('Em qual retiro vai trabalhar hoje?')).toBeTruthy();
    expect(screen.getByText('Nada para hoje')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retiro Norte/ }));
    expect(screen.getByText('Começar no Retiro Norte?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    expect(await screen.findByText('Cocho do Buriti')).toBeTruthy();
  });

  it('só o admin vê o atalho do lançamento retroativo', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    const admin = await renderizarNoCampo({ caminho: LISTA, perfil: 'admin', retiros: [I.retiroNorte] });
    await screen.findByText('Cocho do Buriti');
    expect(screen.getByRole('link', { name: 'Lançamento retroativo' })).toBeTruthy();
    admin.unmount();
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    await screen.findByText('Cocho do Buriti');
    expect(screen.queryByRole('link', { name: 'Lançamento retroativo' })).toBeNull();
  });
});
