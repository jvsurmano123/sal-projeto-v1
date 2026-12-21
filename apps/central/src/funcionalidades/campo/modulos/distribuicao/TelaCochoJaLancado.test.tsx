import type { EventoDoPacote } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const COCHO = `/campo/${I.fazenda}/distribuicao/${I.cochoBuriti}`;
const LISTA = `/campo/${I.fazenda}/distribuicao`;
const JOAO = '00000000-0000-4000-8952-000000000041';
const ANTERIOR = '00000000-0000-4000-8952-000000000042';

const ANTERIOR_DO_JOAO: EventoDoPacote = {
  id: ANTERIOR,
  tipo: 'distribuicao',
  diaFato: HOJE_NO_CAMPO,
  registradoEm: '2026-12-03T11:12:00.000Z',
  autorId: JOAO,
  situacao: 'aceito',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 9,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const PACOTE_COM_O_ANTERIOR = pacoteDoCampoDeTeste({
  versoes: {},
  eventos: [ANTERIOR_DO_JOAO],
  pessoas: [{ usuarioId: JOAO, nome: 'João' }],
});

describe('D-952 · cocho já lançado no dia', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('avisa quantidade, hora e quem lançou, e sem escolha o botão diz o que falta e não grava', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: COCHO,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
      pacote: PACOTE_COM_O_ANTERIOR,
    });
    expect(await screen.findByText('Este cocho já recebeu 9 sacos às 07:12, por João.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Escolha: segunda distribuição ou corrigir' }));
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(0);
  });

  it('o capataz não corrige o lançamento de outra pessoa e vê o motivo escrito', async () => {
    await renderizarNoCampo({
      caminho: COCHO,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
      pacote: PACOTE_COM_O_ANTERIOR,
    });
    const corrigir = await screen.findByRole('radio', { name: /Corrigir a anterior/ });
    expect(corrigir.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Só o gerente ou o admin corrige o lançamento de outra pessoa.')).toBeTruthy();
  });

  it('segunda distribuição grava um lançamento novo, que soma, sem apontar para o anterior', async () => {
    const { cofre, enviados } = await renderizarNoCampo({
      caminho: COCHO,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
      pacote: PACOTE_COM_O_ANTERIOR,
    });
    fireEvent.click(await screen.findByRole('radio', { name: /Segunda distribuição/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 1 saco' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({ tipo: 'distribuicao', payload: { cochoId: I.cochoBuriti, sacos: 1 } });
    expect(item?.lancamento.payload).not.toHaveProperty('corrigeLancamentoId');
    expect(item?.situacao).toBe('aguardando_envio');
    expect(enviados).toHaveLength(0);
  });

  it('o gerente corrige a anterior: grava com o id do anterior e a quantidade nova', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    const { cofre } = await renderizarNoCampo({
      caminho: COCHO,
      perfil: 'gerente',
      retiros: [I.retiroNorte],
      pacote: PACOTE_COM_O_ANTERIOR,
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('radio', { name: /Corrigir a anterior/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 3 sacos' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({
      tipo: 'distribuicao',
      payload: { cochoId: I.cochoBuriti, sacos: 3, corrigeLancamentoId: ANTERIOR },
    });
    expect(await screen.findByText('Corrigido · 3 sacos')).toBeTruthy();
  });

  it('sem sinal, com o anterior ainda na fila do aparelho, avisa "por você" e corrige o da fila', async () => {
    const { cofre, roteador, enviados } = await renderizarNoCampo({
      caminho: COCHO,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 2 sacos' }));
    expect(await screen.findByText('Salvo · 2 sacos')).toBeTruthy();
    await act(async () => {
      await roteador.navigate(LISTA);
    });
    await act(async () => {
      await roteador.navigate(COCHO);
    });
    expect(await screen.findByText('Este cocho já recebeu 2 sacos às 10:00, por você.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('radio', { name: /Corrigir a anterior/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Salvar ·/ }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(2);
    });
    const [primeiro, correcao] = await cofre.lerFila(I.fazenda);
    expect(correcao?.lancamento.payload).toMatchObject({ corrigeLancamentoId: primeiro?.lancamento.id });
    expect(correcao?.situacao).toBe('aguardando_envio');
    expect(enviados).toHaveLength(0);
  });
});
