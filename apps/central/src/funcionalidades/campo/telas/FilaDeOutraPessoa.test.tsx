import 'fake-indexeddb/auto';
import { criarLancarNoCampo, type CofreDoCampo } from '@central/aplicacao';
import { AGORA_NO_CAMPO, criarRelogioEmMemoria } from '@central/aplicacao/testes';
import type { FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { abrirBancoDoAparelho, type BancoDoAparelho } from '../../../plataforma/campo/bancoDoAparelho.ts';
import { criarCofreDoCampoDexie } from '../../../plataforma/campo/cofreDoCampoDexie.ts';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';
import { criarCampoDeTeste, IDS_DO_CAMPO as I } from '../testes/renderizarNoCampo.tsx';

const ANTONIO = { ...usuarioDoCampo('suplementador'), id: 'antonio-no-aparelho' };

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 1,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const abertos: BancoDoAparelho[] = [];
let sequencia = 0;

afterEach(() => {
  for (const banco of abertos.splice(0)) banco.close();
});

async function aparelhoComFilaDoAntonio(lancamentos: number): Promise<CofreDoCampo> {
  sequencia += 1;
  const banco = abrirBancoDoAparelho(`fila-de-outra-pessoa-${String(sequencia)}`);
  abertos.push(banco);
  const cofre = criarCofreDoCampoDexie(banco);
  await cofre.guardarPacote(pacoteDoCampoDeTeste({ versoes: {} }));
  let proximo = 0;
  const lancar = criarLancarNoCampo({
    cofre,
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: {
      gerar: () => {
        proximo += 1;
        return `01900000-0000-7000-9000-${String(sequencia).padStart(4, '0')}${String(proximo).padStart(8, '0')}`;
      },
    },
  });
  for (let vez = 0; vez < lancamentos; vez += 1) {
    const lancado = await lancar({
      usuario: ANTONIO,
      autorNome: 'Antônio Batista Neves',
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      fato: DISTRIBUICAO,
    });
    expect(lancado.ok).toBe(true);
  }
  return cofre;
}

function abrirComoAdmin(cofre: CofreDoCampo, caminho: string) {
  const { campo } = criarCampoDeTeste({ cofre, perfil: 'admin', pacote: pacoteDoCampoDeTeste({ versoes: {} }) });
  const roteador = createMemoryRouter(rotasDoCampo(), { initialEntries: [caminho] });
  return render(
    <ProvedorDoCampo campo={campo}>
      <RouterProvider router={roteador} />
    </ProvedorDoCampo>,
  );
}

async function faixa(texto: RegExp): Promise<HTMLElement> {
  return waitFor(() => {
    const achada = screen.getAllByRole('status').find((elemento) => texto.test(elemento.textContent));
    if (achada === undefined) throw new Error(`faixa não encontrada: ${String(texto)}`);
    return achada;
  });
}

describe('C1.3.2 · fila de outra pessoa no mesmo aparelho (D-956, D-986)', () => {
  it('T-501 · quem está logado vê os lançamentos do Antônio aguardando envio, fora da própria conta', async () => {
    const cofre = await aparelhoComFilaDoAntonio(2);
    abrirComoAdmin(cofre, `/campo/${I.fazenda}`);
    expect(await faixa(/Há 2 lançamentos de Antônio Batista Neves aguardando envio/)).toBeTruthy();
    expect(await faixa(/Sem sinal · nada para enviar/)).toBeTruthy();
  });

  it('T-501 e T-592 · o item do Antônio que foi para a revisão aparece com o nome e o estado', async () => {
    const cofre = await aparelhoComFilaDoAntonio(2);
    const [primeiro] = await cofre.lerFila(I.fazenda);
    if (primeiro === undefined) throw new Error('a fila do aparelho ficou vazia');
    await cofre.marcar([
      {
        id: primeiro.lancamento.id,
        situacao: 'em_revisao',
        erro: { codigo: 'vinculo_desativado', campo: null },
        enviadoEm: '2026-12-03T12:00:00.000Z',
      },
    ]);
    abrirComoAdmin(cofre, `/campo/${I.fazenda}/pendencias`);
    const secao = await screen.findByRole('region', { name: 'Lançamentos de Antônio Batista Neves' });
    expect(secao.textContent).toContain(
      '1 lançamento de Antônio Batista Neves foi para a revisão do dono ou do consultor',
    );
    expect(secao.textContent).toContain('Há 1 lançamento de Antônio Batista Neves aguardando envio');
    expect(within(secao).getByText('Em revisão')).toBeTruthy();
    expect(within(secao).getByText('Na fila')).toBeTruthy();
    expect(screen.queryByText(/só sobem quando ela entrar de novo/)).toBeNull();
  });

  it('D-956 · quem está logado não abre, não corrige e não descarta o lançamento do Antônio', async () => {
    const cofre = await aparelhoComFilaDoAntonio(1);
    const [item] = await cofre.lerFila(I.fazenda);
    if (item === undefined) throw new Error('a fila do aparelho ficou vazia');
    await cofre.marcar([
      { id: item.lancamento.id, situacao: 'recusado', erro: null, enviadoEm: '2026-12-03T12:00:00.000Z' },
    ]);
    abrirComoAdmin(cofre, `/campo/${I.fazenda}/pendencias`);
    const secao = await screen.findByRole('region', { name: 'Lançamentos de Antônio Batista Neves' });
    expect(within(secao).getByText('Falhou')).toBeTruthy();
    expect(within(secao).queryAllByRole('button')).toEqual([]);
    expect(within(secao).queryAllByRole('link')).toEqual([]);
    expect(screen.queryByRole('button', { name: /Descartar/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Corrigir/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('item antigo, sem nome guardado, aparece como de outra pessoa', async () => {
    const cofre = await aparelhoComFilaDoAntonio(0);
    await cofre.enfileirar({
      fazendaId: I.fazenda,
      autorId: ANTONIO.id,
      hoje: HOJE_NO_CAMPO,
      decisao: 'pode',
      situacao: 'aguardando_envio',
      erro: null,
      enviadoEm: null,
      lancamento: {
        id: '01900000-0000-7000-9000-999900000001',
        fazendaId: I.fazenda,
        diaFato: HOJE_NO_CAMPO,
        registradoEm: '2026-12-03T11:00:00.000Z',
        payloadVersao: 3,
        regraVersao: '1',
        versoesConhecidas: {},
        ...DISTRIBUICAO,
      },
    });
    abrirComoAdmin(cofre, `/campo/${I.fazenda}`);
    expect(await faixa(/Há 1 lançamento de outra pessoa aguardando envio/)).toBeTruthy();
  });
});
