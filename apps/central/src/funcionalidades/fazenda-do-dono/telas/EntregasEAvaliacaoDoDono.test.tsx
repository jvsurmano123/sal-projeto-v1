import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { falha, sucesso } from '@central/dominio';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  ADMIN_DA_FAZENDA_DE_TESTE,
  CENTRAL_COMPLETA,
  CHAVE_DE_ENTREGA_DE_TESTE,
} from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import type { EventoParaAvaliar, ExemplosDaFazenda, PedidoDaNotaRapida } from '../portas.ts';

configure({ asyncUtilTimeout: 5_000 });

const ENTREGA = 'Fechamento de consumo · outubro 2026';
const ENDERECO = 'https://projeto.supabase.co/functions/v1/abrir-entrega?token=abc123';

const EVENTOS: ReadonlyArray<EventoParaAvaliar> = [
  { tipo: 'visita', eventoId: 'visita-1', titulo: 'Visita mensal', quando: '01/12' },
  { tipo: 'entrega', eventoId: 'entrega-9', titulo: 'PAN 2027 v2', quando: '30/11' },
];

const SO_A_VISITA: ReadonlyArray<EventoParaAvaliar> = [
  { tipo: 'visita', eventoId: 'visita-1', titulo: 'Visita mensal', quando: '01/12' },
];

function criarAvaliacao(eventos: ReadonlyArray<EventoParaAvaliar> = EVENTOS) {
  const notas: PedidoDaNotaRapida[] = [];
  const fazenda: Partial<ExemplosDaFazenda> = {
    lerEventosParaAvaliar: () => Promise.resolve(sucesso({ origem: 'banco', conteudo: eventos })),
    responderNotaRapida: (pedido) => {
      notas.push(pedido);
      return Promise.resolve(sucesso('gravado' as const));
    },
    gerarLinkDaEntrega: () =>
      Promise.resolve(sucesso({ linkId: 'link-1', endereco: ENDERECO, venceEm: '2027-01-01T15:00:00Z' })),
  };
  return { fazenda, notas };
}

async function abrir(papel: PapelDaPessoaNaFazenda, trecho: string, fazendaDoDono: Partial<ExemplosDaFazenda>) {
  abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: `/fazenda/f1/${trecho}`,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel,
        permissoes: permissoesDaPessoaNaFazenda(papel),
      },
    ],
    fazendaDoDono,
  });
  await screen.findByRole('navigation', { name: 'Navegação principal' });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
}

describe('T-401 · D-949 · entregas recebidas pelo dono', () => {
  it('o dono gera o link seguro da entrega e vê o endereço para copiar', async () => {
    await abrir('dono_cliente', 'entregas', criarAvaliacao().fazenda);
    fireEvent.click(await screen.findByRole('button', { name: `Gerar link de ${ENTREGA}` }));
    const painel = await screen.findByRole('region', { name: `Link seguro de ${ENTREGA}` });
    expect(within(painel).getByDisplayValue(ENDERECO)).toBeTruthy();
    expect(within(painel).getByText(`Link de ${ENTREGA} · vence 01/01`)).toBeTruthy();
  });

  it('a falha ao gerar o link aparece com o motivo', async () => {
    await abrir('dono_cliente', 'entregas', {
      gerarLinkDaEntrega: () => Promise.resolve(falha({ codigo: 'sem_conexao' })),
    });
    fireEvent.click(await screen.findByRole('button', { name: `Gerar link de ${ENTREGA}` }));
    expect(await screen.findByText(/Sem sinal: o link não foi gerado/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: `Link seguro de ${ENTREGA}` })).toBeNull();
  });

  it('D-641 · a nota rápida de 1 a 5 grava pela porta com o evento da entrega', async () => {
    const { fazenda, notas } = criarAvaliacao();
    await abrir('admin', 'entregas', fazenda);
    fireEvent.click(await screen.findByRole('button', { name: `Nota 4 de 5 para ${ENTREGA}` }));
    expect(await screen.findByText('Obrigado! Nota 4 enviada para a gestão da Máxima.')).toBeTruthy();
    expect(notas).toEqual([
      { id: CHAVE_DE_ENTREGA_DE_TESTE, fazendaId: 'f1', eventoTipo: 'entrega', eventoId: 'e1', nota: 4 },
    ]);
  });
});

describe('T-409 · D-964 · cartão "como foi?" no início do dono', () => {
  it('grava a nota da visita, passa para a entrega e "Agora não" dispensa e tira o cartão', async () => {
    const { fazenda, notas } = criarAvaliacao();
    await abrir('dono_cliente', 'inicio', fazenda);
    const cartao = await screen.findByRole('region', { name: 'Como foi?' });
    expect(within(cartao).getByText('Visita: Visita mensal')).toBeTruthy();
    fireEvent.click(within(cartao).getByRole('button', { name: 'Nota 5 de 5 para Visita mensal' }));
    expect(await screen.findByText('Entrega: PAN 2027 v2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Como foi?' })).toBeNull();
    });
    expect(notas.map(({ eventoTipo, eventoId, nota }) => [eventoTipo, eventoId, nota])).toEqual([
      ['visita', 'visita-1', 5],
      ['entrega', 'entrega-9', null],
    ]);
  });

  it('depois de responder o último, agradece e o cartão não volta', async () => {
    const { fazenda } = criarAvaliacao(SO_A_VISITA);
    await abrir('gerente', 'inicio', fazenda);
    fireEvent.click(await screen.findByRole('button', { name: 'Nota 3 de 5 para Visita mensal' }));
    expect(await screen.findByText('Obrigado! A sua nota foi para a gestão da Máxima.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Como foi?' })).toBeNull();
  });

  it('D-642 · quem só lê não vê o cartão', async () => {
    await abrir('leitura', 'inicio', criarAvaliacao().fazenda);
    expect(await screen.findByRole('heading', { level: 1, name: 'Serra Dourada' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Como foi?' })).toBeNull();
  });

  it('se a leitura falhar, mostra o erro com "Tentar de novo"', async () => {
    await abrir('dono_cliente', 'inicio', {
      lerEventosParaAvaliar: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
    });
    expect(await screen.findByText('O servidor não respondeu')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
