import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { abrir, esperarNaFila, I } from './apoio.ts';
import { abrirComoConsultor } from './apoioDoConsultor.tsx';

afterEach(cleanup);

describe('T-550 · menu do pasto', () => {
  it('leva a avaliação, chuva e vedação', async () => {
    await abrir('pasto');
    const menu = await screen.findByRole('navigation', { name: 'Lançamentos do pasto' });
    expect(menu.textContent).toContain('Avaliação de pasto');
    expect(menu.textContent).toContain('Chuva');
    expect(menu.textContent).toContain('Vedação de pasto');
  });
});

describe('T-550 · avaliação de pasto', () => {
  it('sem pasto escolhido o botão diz o que falta e nada entra na fila', async () => {
    const { cofre } = await abrir('pasto/avaliacao');
    const botao = await screen.findByRole('button', { name: 'Escolha o pasto' });
    fireEvent.click(botao);
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('salva uma avaliação na fila do aparelho com o payload certo', async () => {
    const { cofre } = await abrir('pasto/avaliacao');
    fireEvent.change(await screen.findByLabelText('Pasto'), { target: { value: I.pastoBuriti } });
    fireEvent.click(screen.getByRole('radio', { name: 'Degradado' }));
    fireEvent.click(screen.getByRole('radio', { name: '2' }));
    fireEvent.change(screen.getByLabelText('Altura do capim'), { target: { value: '28' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar avaliação' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({
      tipo: 'avaliacao_pasto',
      payload: { pastoId: I.pastoBuriti, condicao: 'ruim', infestacao: 2, alturaCm: 28, perfilInvasoras: null },
    });
    expect(await screen.findByText('Avaliação salva')).toBeTruthy();
  });
});

describe('T-551 · chuva', () => {
  it('lança os milímetros do pluviômetro e guarda 1 item na fila', async () => {
    const { cofre } = await abrir('pasto/chuva');
    fireEvent.change(await screen.findByLabelText('Retiro'), { target: { value: I.retiroNorte } });
    fireEvent.change(await screen.findByLabelText('Chuva em Sede'), { target: { value: '12,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chuva' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({
      tipo: 'chuva',
      payload: { retiroId: I.retiroNorte, leituras: [{ pluviometroId: I.pluviometro, milimetros: 12.5 }] },
    });
  });

  it('"não lido" tira o pluviômetro da leitura e o botão pede a chuva', async () => {
    await abrir('pasto/chuva');
    fireEvent.change(await screen.findByLabelText('Retiro'), { target: { value: I.retiroNorte } });
    fireEvent.click(await screen.findByRole('button', { name: 'Não lido' }));
    expect(screen.getByRole('button', { name: 'Informe a chuva lida' })).toBeTruthy();
  });

  it('mostra o total do mês de cada pluviômetro', async () => {
    const pacote = pacoteDoCampoDeTeste({
      eventos: [
        {
          id: '00000000-0000-4000-8099-000000000001',
          tipo: 'chuva',
          diaFato: '2026-12-01',
          registradoEm: '2026-12-01T10:00:00.000Z',
          autorId: I.usuario,
          situacao: 'aceito',
          payload: { retiroId: I.retiroNorte, leituras: [{ pluviometroId: I.pluviometro, milimetros: 20 }] },
        },
      ],
    });
    await abrir('pasto/chuva', { pacote });
    fireEvent.change(await screen.findByLabelText('Retiro'), { target: { value: I.retiroNorte } });
    expect(await screen.findByText('Mês: 20,0 mm')).toBeTruthy();
  });
});

describe('T-552 · vedação de pasto', () => {
  it('o consultor responsável salva a vedação com início, fim e motivo', async () => {
    const { cofre } = await abrirComoConsultor('pasto/vedacao');
    fireEvent.change(await screen.findByLabelText('Pasto'), { target: { value: I.pastoBuriti } });
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Fim'), { target: { value: '2026-12-20' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Reforma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vedação' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({
      tipo: 'vedacao',
      payload: { pastoId: I.pastoBuriti, inicio: '2026-12-10', fim: '2026-12-20', motivo: 'reforma' },
    });
  });

  it('período que se sobrepõe a outra vedação mostra o erro e não entra na fila', async () => {
    const { cofre } = await abrirComoConsultor('pasto/vedacao');
    fireEvent.change(await screen.findByLabelText('Pasto'), { target: { value: I.pastoIpe } });
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: '2027-03-01' } });
    fireEvent.change(screen.getByLabelText('Fim'), { target: { value: '2027-03-05' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar vedação' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Já existe uma vedação');
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('perfil da fazenda não registra vedação: o botão avisa e nada entra na fila', async () => {
    const { cofre } = await abrir('pasto/vedacao');
    fireEvent.click(await screen.findByRole('button', { name: 'Só o consultor registra vedação' }));
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });
});
