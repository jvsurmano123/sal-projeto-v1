import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
  it('com sinal, parar a gravação mostra o rascunho como dados de exemplo e nada entra na fila', async () => {
    const { cofre } = await abrir('voz?tela=chuva', { online: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Começar a gravar' }));
    expect(screen.getByText('Gravando · 0:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Parar de gravar' }));
    expect(await screen.findByText('Preenchido pela voz · confira')).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Exemplo · não lança nada' }));
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('sem sinal, o áudio fica guardado e vira rascunho quando conectar', async () => {
    await abrir('voz?tela=chuva', { online: false });
    fireEvent.click(await screen.findByRole('button', { name: 'Começar a gravar' }));
    expect(screen.getByText(/Sem sinal: o áudio fica guardado/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Parar de gravar' }));
    expect(await screen.findByText(/vira rascunho quando conectar/)).toBeTruthy();
  });

  it('Corrigir abre o formulário da tela', async () => {
    const { roteador } = await abrir('voz?tela=chuva', { online: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Começar a gravar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Parar de gravar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Corrigir' }));
    expect(roteador.state.location.pathname).toBe(`/campo/${I.fazenda}/pasto/chuva`);
  });
});

describe('T-591 · como fazer', () => {
  it('sem sinal avisa que os guias precisam de internet', async () => {
    await abrir('como-fazer', { online: false });
    expect(await screen.findByText(/os guias precisam de internet/)).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
  });

  it('com sinal abre o guia e mostra os passos de exemplo', async () => {
    await abrir('como-fazer', { online: true });
    fireEvent.click(await screen.findByRole('button', { name: /Como ler o pluviômetro/ }));
    expect(screen.getByRole('region', { name: 'Como ler o pluviômetro' })).toBeTruthy();
  });
});
