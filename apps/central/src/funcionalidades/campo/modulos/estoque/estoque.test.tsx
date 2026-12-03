import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const ESTOQUE = `/campo/${I.fazenda}/estoque`;

describe('T-530 · entrada de estoque', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('lança só a quantidade, sem campo de preço, e grava na fila', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: ESTOQUE, perfil: 'suplementador', retiros: [I.retiroNorte] });
    expect(await screen.findByText('— pendente')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: /preço/i })).toBeNull();
    expect(screen.queryByText(/R\$/)).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'kg' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Saco 25 kg' }));
    fireEvent.change(screen.getByLabelText('Quantidade recebida'), { target: { value: '40' } });
    expect(screen.getByText('= 1.000,0 kg · o saldo passa a 1.200,0 kg')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar entrada' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({
      tipo: 'estoque_entrada',
      payload: { insumoId: I.nucleo, embalagemId: I.saco25, embalagens: 40, observacao: null },
    });
  });

  it('sem quantidade o botão diz o que falta', async () => {
    await renderizarNoCampo({ caminho: ESTOQUE, perfil: 'suplementador', retiros: [I.retiroNorte] });
    expect(await screen.findByRole('button', { name: 'Informe a quantidade' })).toBeTruthy();
  });
});

describe('T-531 · baixa de estoque', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exige o motivo escrito e grava a baixa com o motivo', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${ESTOQUE}/baixa`,
      perfil: 'suplementador',
      retiros: [I.retiroNorte],
    });
    fireEvent.change(await screen.findByLabelText('Quantidade que saiu'), { target: { value: '30' } });
    const bloqueado = screen.getByRole('button', { name: 'Escreva o motivo da baixa' });
    fireEvent.click(bloqueado);
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: 'Sacos molhados na chuva' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar baixa' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({
      tipo: 'estoque_baixa',
      payload: { itens: [{ insumoId: I.nucleo, quilos: 30 }], motivo: 'Sacos molhados na chuva' },
    });
  });

  it('baixa maior que o saldo é recusada com mensagem clara', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${ESTOQUE}/baixa`,
      perfil: 'suplementador',
      retiros: [I.retiroNorte],
    });
    fireEvent.change(await screen.findByLabelText('Quantidade que saiu'), { target: { value: '9999' } });
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: 'Perda' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar baixa' }));
    expect((await screen.findByRole('alert')).textContent).toContain('saldo');
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });
});

describe('T-532 · contagem de estoque', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('gerente conta sem sinal: o ajuste fica no aparelho e vai para aprovação', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${ESTOQUE}/contagem`,
      perfil: 'gerente',
      retiros: [I.retiroNorte],
      online: false,
    });
    const nucleo = within(await screen.findByRole('region', { name: 'Núcleo' }));
    fireEvent.change(nucleo.getByLabelText('Contado'), { target: { value: '150' } });
    fireEvent.change(within(screen.getByRole('region', { name: 'Vermífugo' })).getByLabelText('Contado'), {
      target: { value: '2' },
    });
    expect(within(screen.getByRole('region', { name: 'Vermífugo' })).getByText('Bate')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Sal comum' })).getByText('não contado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Escreva o motivo de cada ajuste' }));
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
    fireEvent.change(nucleo.getByLabelText('Motivo do ajuste'), { target: { value: '5 sacos molhados na chuva' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar para aprovação · 1 ajuste · −50,0 kg' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.decisao).toBe('pode_com_aprovacao');
    expect(item?.lancamento).toMatchObject({
      tipo: 'estoque_ajuste',
      payload: { insumoId: I.nucleo, quilosContados: 150, saldoNaContagem: 200, motivo: '5 sacos molhados na chuva' },
    });
    expect(await screen.findByText('Enviado para aprovação')).toBeTruthy();
  });

  it('admin salva a contagem direto, sem aprovação', async () => {
    await renderizarNoCampo({ caminho: `${ESTOQUE}/contagem`, perfil: 'admin', retiros: [I.retiroNorte] });
    const nucleo = within(await screen.findByRole('region', { name: 'Núcleo' }));
    fireEvent.change(nucleo.getByLabelText('Contado'), { target: { value: '210' } });
    fireEvent.change(nucleo.getByLabelText('Motivo do ajuste'), { target: { value: 'Achei mais sacos' } });
    expect(screen.getByRole('button', { name: 'Salvar contagem · 1 ajuste · +10,0 kg' })).toBeTruthy();
  });

  it('suplementador não faz contagem: a aba fica desabilitada e o endereço direto explica', async () => {
    await renderizarNoCampo({ caminho: ESTOQUE, perfil: 'suplementador', retiros: [I.retiroNorte] });
    const aba = await screen.findByRole('tab', { name: 'Contagem' });
    expect(aba.getAttribute('disabled')).not.toBeNull();
  });

  it('endereço direto da contagem sem permissão mostra o aviso', async () => {
    await renderizarNoCampo({ caminho: `${ESTOQUE}/contagem`, perfil: 'suplementador', retiros: [I.retiroNorte] });
    expect(await screen.findByText('Seu perfil não faz contagem')).toBeTruthy();
  });
});
