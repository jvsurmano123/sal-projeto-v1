import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirPendencias, novoItem } from './aparelhoComPendencias.tsx';
import { IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

const TITULO = 'Este cocho já tem distribuição neste dia';

async function abrirComOutra() {
  const recusado = novoItem({ situacao: 'recusado' });
  const { cofre } = await abrirPendencias({ itens: [recusado, novoItem()] });
  const situacoes = async () => (await cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao);
  fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
  return { cofre, situacoes, dialogo: await screen.findByRole('dialog', { name: TITULO }) };
}

describe('SAA-263 · tentar de novo não lança o cocho duas vezes sem perguntar', () => {
  it('cancelar fecha a pergunta e não muda nada', async () => {
    const { situacoes, dialogo } = await abrirComOutra();
    expect(dialogo.textContent).toContain('os sacos dos dois somam');
    expect(await situacoes()).toEqual(['recusado', 'aguardando_envio']);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await situacoes()).toEqual(['recusado', 'aguardando_envio']);
  });

  it('confirmar manda a segunda para a fila', async () => {
    const { situacoes, dialogo } = await abrirComOutra();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Enviar esta também' }));
    await waitFor(async () => {
      expect(await situacoes()).toEqual(['aguardando_envio', 'aguardando_envio']);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('outro tipo de lançamento volta para a fila sem pergunta', async () => {
    const acao = { tipo: 'acao_feita', payload: { acaoId: I.acao, observacao: null } } as const;
    const { cofre } = await abrirPendencias({ itens: [novoItem({ situacao: 'recusado' }, acao), novoItem({}, acao)] });
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(async () => {
      expect((await cofre.lerFila(I.fazenda))[0]?.situacao).toBe('aguardando_envio');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('se o aparelho falhar, avisa e o lançamento continua recusado', async () => {
    const { cofre } = await abrirPendencias({ itens: [novoItem({ situacao: 'recusado' })] });
    vi.spyOn(cofre, 'reabrir').mockRejectedValueOnce(new Error('banco fechado'));
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Não deu para tentar de novo. Toque outra vez.')).toBeTruthy();
    expect((await cofre.lerFila(I.fazenda))[0]?.situacao).toBe('recusado');
  });
});

describe('SAA-263 · corrigir não lança o cocho duas vezes sem perguntar', () => {
  async function salvarCorrecao() {
    const { cofre } = await abrirPendencias({ itens: [novoItem({ situacao: 'recusado' }), novoItem()] });
    const situacoes = async () => (await cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao);
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar correção' }));
    return { situacoes, dialogo: await screen.findByRole('dialog', { name: TITULO }) };
  }

  it('cancelar volta para a correção e não muda nada', async () => {
    const { situacoes, dialogo } = await salvarCorrecao();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Salvar correção' })).toBeTruthy();
    expect(await situacoes()).toEqual(['recusado', 'aguardando_envio']);
  });

  it('confirmar guarda a correção na fila e volta para Pendências', async () => {
    const { situacoes, dialogo } = await salvarCorrecao();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar esta também' }));
    expect(await screen.findByText('Pendências de envio')).toBeTruthy();
    expect(await situacoes()).toEqual(['aguardando_envio', 'aguardando_envio']);
  });
});
