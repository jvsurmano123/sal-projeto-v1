import { falha, sucesso } from '@central/dominio';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AvisoNoAparelho, SituacaoDoAvisoNoAparelho } from '../portas.ts';
import { PainelDoAvisoNesteAparelho } from './AvisoNesteAparelho.tsx';

function aviso(situacao: SituacaoDoAvisoNoAparelho, mudancas: Partial<AvisoNoAparelho> = {}): AvisoNoAparelho {
  return {
    ler: vi.fn(() => Promise.resolve(situacao)),
    ligar: vi.fn(() => Promise.resolve(sucesso<SituacaoDoAvisoNoAparelho>('ligado'))),
    desligar: vi.fn(() => Promise.resolve(sucesso<SituacaoDoAvisoNoAparelho>('desligado'))),
    esquecerAoSair: vi.fn(() => Promise.resolve()),
    retomarPendencias: vi.fn(() => Promise.resolve()),
    ...mudancas,
  };
}

describe('D5 · T-112 · aviso neste aparelho', () => {
  it('só pede a permissão depois do toque e mostra ligado', async () => {
    const porta = aviso('desligado');
    render(<PainelDoAvisoNesteAparelho aviso={porta} origem="banco" />);

    const botao = await screen.findByRole('button', { name: 'Ligar avisos neste aparelho' });
    expect(porta.ligar).not.toHaveBeenCalled();
    fireEvent.click(botao);

    expect(await screen.findByText('Avisos ligados neste aparelho.')).toBeTruthy();
    expect(porta.ligar).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Desligar neste aparelho' })).toBeTruthy();
  });

  it('permissão negada mostra o aviso discreto e diz que segue por e-mail (D-1036)', async () => {
    render(<PainelDoAvisoNesteAparelho aviso={aviso('bloqueado')} origem="banco" />);

    expect(await screen.findByText('Avisos bloqueados neste navegador')).toBeTruthy();
    expect(screen.getByText(/chegam por e-mail/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ligar avisos neste aparelho' })).toBeNull();
  });

  it('negar no pedido avisa que segue por e-mail e passa a mostrar bloqueado', async () => {
    const ler = vi.fn<AvisoNoAparelho['ler']>().mockResolvedValueOnce('desligado').mockResolvedValueOnce('bloqueado');
    const porta = aviso('desligado', {
      ler,
      ligar: vi.fn(() => Promise.resolve(falha({ codigo: 'negado' as const }))),
    });
    render(<PainelDoAvisoNesteAparelho aviso={porta} origem="banco" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Ligar avisos neste aparelho' }));

    expect(
      await screen.findByText(/não foram permitidos neste aparelho\. Eles seguem chegando por e-mail/),
    ).toBeTruthy();
    expect(await screen.findByText('Avisos bloqueados neste navegador')).toBeTruthy();
  });

  it('no iPhone sem instalar ensina a pôr a Central na tela de início', async () => {
    render(<PainelDoAvisoNesteAparelho aviso={aviso('instalar_no_iphone')} origem="banco" />);

    expect(await screen.findByText('Instale a Central para receber avisos no iPhone')).toBeTruthy();
    expect(screen.getByText('Escolha “Adicionar à Tela de Início” e confirme.')).toBeTruthy();
  });

  it('sem chave no ambiente e sem suporte, explica e não oferece o botão', async () => {
    const { unmount } = render(<PainelDoAvisoNesteAparelho aviso={aviso('indisponivel')} origem="banco" />);
    expect(await screen.findByText('Indisponível')).toBeTruthy();
    unmount();
    render(<PainelDoAvisoNesteAparelho aviso={aviso('sem_suporte')} origem="banco" />);
    expect(await screen.findByText('Sem suporte')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('desligar volta ao botão de ligar', async () => {
    const porta = aviso('ligado');
    render(<PainelDoAvisoNesteAparelho aviso={porta} origem="banco" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Desligar neste aparelho' }));

    expect(await screen.findByRole('button', { name: 'Ligar avisos neste aparelho' })).toBeTruthy();
    expect(porta.desligar).toHaveBeenCalledOnce();
  });

  it('nos dados de exemplo não toca no aparelho', async () => {
    const porta = aviso('ligado');
    render(<PainelDoAvisoNesteAparelho aviso={porta} origem="exemplo" />);

    fireEvent.click(screen.getByRole('button', { name: 'Ligar avisos neste aparelho' }));

    expect(await screen.findByText('Exemplo: nada mudou neste aparelho.')).toBeTruthy();
    expect(porta.ler).not.toHaveBeenCalled();
    expect(porta.ligar).not.toHaveBeenCalled();
  });
});
