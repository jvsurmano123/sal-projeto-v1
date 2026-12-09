import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { abrir, esperarNaFila, I } from './apoio.ts';

afterEach(cleanup);

describe('T-580 · ações', () => {
  it('ação com prazo vencido aparece como atrasada', async () => {
    await abrir('acoes');
    expect(await screen.findByText('Atrasada')).toBeTruthy();
    expect(screen.getByText('Arrumar cerca')).toBeTruthy();
  });

  it('marcar feita guarda 1 item e move a ação para as feitas do mês', async () => {
    const { cofre } = await abrir('acoes');
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar feita: Arrumar cerca' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({ tipo: 'acao_feita', payload: { acaoId: I.acao, observacao: null } });
    expect(await screen.findByText('Feitas este mês · 1')).toBeTruthy();
  });

  it('D-955 · o capataz vê a ação do retiro dele e o vaqueiro não vê a de outra pessoa', async () => {
    const doNorte = {
      id: '00000000-0000-4000-8017-000000000099',
      retiroId: I.retiroNorte,
      titulo: 'Cocho do Norte',
      detalhe: null,
      area: 'pastagem',
      prioridade: 'media' as const,
      prazo: '2026-12-10',
      responsavelId: '00000000-0000-4000-8018-000000000099',
      origem: 'avulsa',
      situacao: 'aberta' as const,
      feitaEm: null,
    };
    const pacote = pacoteDoCampoDeTeste({ acoes: [doNorte] });
    await abrir('acoes', { perfil: 'capataz', retiros: [I.retiroNorte], pacote });
    expect(await screen.findByText('Cocho do Norte')).toBeTruthy();
    cleanup();
    await abrir('acoes', { perfil: 'vaqueiro', retiros: [I.retiroNorte], pacote });
    expect(await screen.findByText('Nenhuma ação aberta')).toBeTruthy();
    expect(screen.queryByText('Cocho do Norte')).toBeNull();
  });

  it('comentar guarda o texto e mostra o contador de comentários', async () => {
    const { cofre } = await abrir('acoes');
    fireEvent.click(await screen.findByRole('button', { name: 'Comentar' }));
    fireEvent.change(screen.getByLabelText('Comentário'), { target: { value: 'Falta arame' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar comentário em Arrumar cerca' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({ tipo: 'acao_comentada', payload: { acaoId: I.acao, texto: 'Falta arame' } });
    expect(await screen.findByText('1 comentário · ver')).toBeTruthy();
  });
});

describe('T-590 · lançar falando', () => {
  it('sem provedor configurado mostra o estado indisponível e não simula gravação', async () => {
    const { cofre } = await abrir('voz?tela=chuva', { online: true });
    expect(await screen.findByText('Indisponível: falta configurar o provedor de voz')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Começar a gravar' })).toBeNull();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('sem sinal o estado indisponível continua igual e nada entra na fila', async () => {
    const { cofre } = await abrir('voz?tela=chuva', { online: false });
    expect(await screen.findByText('Indisponível: falta configurar o provedor de voz')).toBeTruthy();
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });
});

describe('T-591 · como fazer', () => {
  it('sem sinal avisa que o guia precisa de internet e não inventa exemplo', async () => {
    await abrir('como-fazer', { online: false });
    expect(await screen.findByText(/precisa de sinal/)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('sem POP cadastrado mostra o estado vazio real', async () => {
    await abrir('como-fazer', { online: true });
    expect(await screen.findByText('Nenhum POP cadastrado')).toBeTruthy();
  });
});
