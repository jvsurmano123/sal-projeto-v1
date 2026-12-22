import type { ItemDoRoteiroDeVisita, PacoteDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrir, esperarNaFila, I } from '../../rotina/testes/apoio.ts';

const AGENDADA = '0a000000-0000-4000-8000-000000000001';
const CAPATAZ = '0c000000-0000-4000-8000-000000000001';

const CONSULTOR: UsuarioParaAutorizar = {
  id: I.usuario,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

function item(id: string, pergunta: string, fotoObrigatoria: 'sim' | 'nao' = 'nao'): ItemDoRoteiroDeVisita {
  return {
    id,
    pergunta,
    tipo: 'situacao',
    detalheDoTipo: '',
    marca: '',
    sugereAcao: 'nao',
    fotoObrigatoria,
    recomendacaoLigada: '',
  };
}

function pacoteDoConsultor(): PacoteDoCampo {
  return {
    ...pacoteDoCampoDeTeste({ versoes: {} }),
    consultor: {
      roteiro: {
        tipo: 'roteiro_visita',
        tiposDeResposta: ['ok', 'atencao', 'problema'],
        secoes: [
          {
            id: 's1',
            titulo: 'Cochos e rebanho',
            itens: [item('cochos', 'Cochos do Retiro Sede'), item('mortalidade', 'Mortalidade do Garrote 07', 'sim')],
          },
        ],
      },
      agenda: [{ id: AGENDADA, dia: '2026-12-03', hora: '07:30', objetivo: 'Visita mensal', situacao: 'agendada' }],
      acoes: [],
      pessoas: [{ usuarioId: CAPATAZ, nome: 'Seu Antônio', papel: 'capataz' }],
    },
  };
}

function comGps(): void {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        aoAchar: (posicao: { coords: { latitude: number; longitude: number; accuracy: number } }) => void,
      ) => {
        aoAchar({ coords: { latitude: -15.5, longitude: -56.1, accuracy: 8 } });
      },
    },
  });
}

function semGps(): void {
  Reflect.deleteProperty(navigator, 'geolocation');
}

function abrirComoConsultor(rota: string) {
  return abrir(rota, { usuario: CONSULTOR, pacote: pacoteDoConsultor() });
}

beforeEach(comGps);
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  semGps();
});

describe('E1 · T-104 · visita do consultor no celular, sem sinal', () => {
  it('a grade do consultor mostra a visita', async () => {
    await abrirComoConsultor('');
    const grade = await screen.findByRole('navigation', { name: 'Módulos do campo' });
    expect(grade.textContent).toContain('Visita');
  });

  it('abre a visita da agenda com GPS e km e responde o roteiro', async () => {
    const { cofre } = await abrirComoConsultor('visita');
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir visita aqui' }));
    fireEvent.change(await screen.findByLabelText('Km inicial do veículo'), { target: { value: '84.212' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fazer check-in' }));
    const [aberta] = await esperarNaFila(cofre, 1);
    expect(aberta).toMatchObject({
      tipo: 'visita_aberta',
      payload: {
        visitaId: AGENDADA,
        objetivo: 'Visita mensal',
        hora: '07:30',
        kmInicial: 84212,
        local: { precisaoEmMetros: 8 },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: /Cochos do Retiro Sede/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Ok' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    const fila = await esperarNaFila(cofre, 2);
    expect(fila[1]).toMatchObject({
      tipo: 'roteiro_item',
      payload: { visitaId: AGENDADA, itemId: 'cochos', situacao: 'ok' },
    });
    expect(await screen.findByText('1 de 2')).toBeDefined();
  });

  it('gera a ação no item do roteiro com o responsável da fazenda', async () => {
    const { cofre } = await abrirComoConsultor('visita/nova');
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    fireEvent.click(await screen.findByRole('button', { name: /Mortalidade do Garrote 07/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar ação' }));
    fireEvent.change(screen.getByLabelText('O que fazer'), { target: { value: 'Recolher carcaças do Aroeira 1' } });
    fireEvent.change(screen.getByLabelText('Responsável'), { target: { value: CAPATAZ } });
    fireEvent.change(screen.getByLabelText('Área'), { target: { value: 'rebanho' } });
    fireEvent.change(screen.getByLabelText('Prazo'), { target: { value: '2026-12-10' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Gerar ação' }).at(-1) ?? document.body);
    const fila = await esperarNaFila(cofre, 2);
    expect(fila[1]).toMatchObject({
      tipo: 'acao_gerada',
      payload: {
        itemId: 'mortalidade',
        responsavelId: CAPATAZ,
        area: 'rebanho',
        prazo: '2026-12-10',
        prioridade: 'media',
      },
    });
    expect(await screen.findByText('Seu Antônio · até qui 10/12')).toBeDefined();
  });

  it('o item que pede foto não salva Problema sem a foto', async () => {
    await abrirComoConsultor('visita/nova');
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    fireEvent.click(await screen.findByRole('button', { name: /Mortalidade do Garrote 07/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Problema' }));
    expect(screen.getByRole('button', { name: /Este item pede foto/ }).getAttribute('aria-disabled')).toBe('true');
  });

  it('sem GPS a chegada não é gravada e o consultor sabe o que fazer', async () => {
    semGps();
    const { cofre } = await abrirComoConsultor('visita/nova');
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Ligue a localização');
    expect(await cofre.lerFila(I.fazenda)).toEqual([]);
  });

  it('visita avulsa encerrada com os dois km grava os odômetros antes do encerramento', async () => {
    const { cofre } = await abrirComoConsultor('visita');
    fireEvent.click(await screen.findByRole('link', { name: 'Abrir visita avulsa' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    const [aberta] = await esperarNaFila(cofre, 1);
    expect(aberta).toMatchObject({ tipo: 'visita_aberta', payload: { objetivo: 'Visita avulsa' } });

    fireEvent.click(await screen.findByRole('button', { name: 'Ir para a saída' }));
    expect(await screen.findByRole('button', { name: /Complete os odômetros/ })).toBeDefined();
    fireEvent.change(screen.getByLabelText('Km inicial do veículo'), { target: { value: '84212' } });
    fireEvent.change(screen.getByLabelText('Km final do veículo'), { target: { value: '84384' } });
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar visita' }));
    const fila = await esperarNaFila(cofre, 4);
    expect(fila.map(({ tipo }) => tipo)).toEqual([
      'visita_aberta',
      'odometro_inicial',
      'odometro_final',
      'visita_encerrada',
    ]);
    expect(fila[3]).toMatchObject({ payload: { tempoNaFazendaMinutos: 0 } });
  });

  it('sem espaço para encerrar, avisa e a nova tentativa não repete o km já guardado', async () => {
    const { cofre } = await abrirComoConsultor('visita/nova');
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ir para a saída' }));
    fireEvent.change(await screen.findByLabelText('Km inicial do veículo'), { target: { value: '84212' } });
    fireEvent.change(screen.getByLabelText('Km final do veículo'), { target: { value: '84384' } });
    const guardar = cofre.enfileirar;
    vi.spyOn(cofre, 'enfileirar')
      .mockImplementationOnce(guardar)
      .mockImplementationOnce(guardar)
      .mockRejectedValueOnce(new Error('QuotaExceededError'));
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar visita' }));
    const aviso = 'Não deu para guardar no aparelho. Libere espaço e tente de novo.';
    expect(await screen.findByText(aviso)).toBeTruthy();
    expect(screen.getByLabelText('Km final do veículo')).toHaveProperty('value', '84384');
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar visita' }));
    const fila = await esperarNaFila(cofre, 4);
    expect(fila.map(({ tipo }) => tipo)).toEqual([
      'visita_aberta',
      'odometro_inicial',
      'odometro_final',
      'visita_encerrada',
    ]);
  });

  it('encerrar sem km deixa a visita incompleta e não inventa odômetro', async () => {
    const { cofre } = await abrirComoConsultor('visita/nova');
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ir para a saída' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar sem km (a visita fica incompleta)' }));
    const fila = await esperarNaFila(cofre, 2);
    expect(fila.map(({ tipo }) => tipo)).toEqual(['visita_aberta', 'visita_encerrada']);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Fazer check-in' })).toBeNull();
    });
  });
});
