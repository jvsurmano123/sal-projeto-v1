import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const COCHO = `/campo/${I.fazenda}/distribuicao/${I.cochoBuriti}`;

describe('T-511 · lançar distribuição', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('salvar grava um item na fila do aparelho com o payload da distribuição', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }));
    fireEvent.change(screen.getByLabelText('Tinha antes'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Colocou'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reportar problema no cocho' }));
    fireEvent.change(screen.getByLabelText(/Observação/), { target: { value: 'porteira fechada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 2 sacos' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({
      tipo: 'distribuicao',
      diaFato: '2026-12-03',
      payload: {
        cochoId: I.cochoBuriti,
        loteId: I.loteGarrotes,
        suplementoId: I.mineral,
        sacos: 2,
        instrucaoSacos: 1,
        modo: 'hoje',
        detalhes: {
          cochoRuim: true,
          reservatorio: { sacosAntes: 3, sacosColocados: 4 },
          observacao: 'porteira fechada',
        },
      },
    });
    expect(item?.situacao).toBe('aguardando_envio');
    expect(await screen.findByText('Salvo · 2 sacos')).toBeTruthy();
  });

  it('com quantidade zero o botão diz o que falta e não grava nada', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    fireEvent.click(await screen.findByRole('button', { name: 'Menos um saco' }));
    const botao = screen.getByRole('button', { name: 'Informe a quantidade' });
    fireEvent.click(botao);
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('suplemento sem peso do saco bloqueia o botão e explica', async () => {
    const base = pacoteDoCampoDeTeste({ versoes: {} });
    const pacote = {
      ...base,
      cochosDosLotes: base.cochosDosLotes.map((ligacao) => ({ ...ligacao, suplementoId: I.semPeso })),
      pan: [{ categoriaId: I.garrote, mes: 12, suplementoId: I.semPeso, semSuplementacao: false, gCabDia: 100 }],
    };
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte], pacote });
    expect(await screen.findByText(/está sem o peso do saco/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Falta o peso do saco do suplemento' }));
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('cocho fora do retiro do capataz não abre', async () => {
    await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroSul] });
    expect(await screen.findByText('Esse cocho não está na rota de hoje')).toBeTruthy();
  });
});
