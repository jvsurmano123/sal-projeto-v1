import type { FazendaComVinculo, ResumoDaCarteira } from '@central/aplicacao';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirComoPapel,
  CENTRAL_COMPLETA,
  CONSULTOR_DE_TESTE,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';

const AREAS_SEM_BASE = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

const NOTAS_EM_RISCO = [10, 20, 30, 40, 50] as const;

function fazendaDoCliente(nota: number) {
  return {
    fazendaId: `fazenda-${String(nota)}`,
    nome: `Fazenda ${String(nota)}`,
    clienteId: `cliente-${String(nota)}`,
    clienteNome: `Cliente nota ${String(nota)}`,
  };
}

const FAZENDAS_EM_RISCO = NOTAS_EM_RISCO.map(fazendaDoCliente);

const RESUMO_EM_RISCO: ResumoDaCarteira = {
  saudes: NOTAS_EM_RISCO.map((nota) => ({
    fazendaId: `fazenda-${String(nota)}`,
    clienteId: `cliente-${String(nota)}`,
    situacao: 'calculada',
    nota,
    faixa: nota < 40 ? 'vermelho' : 'amarelo',
    areas: AREAS_SEM_BASE,
  })),
  contratos: NOTAS_EM_RISCO.map((nota) => ({ clienteId: `cliente-${String(nota)}`, fim: '2027-01-15' })),
  ultimasVisitas: [],
  alertas: [],
};

const FAZENDA_COM_VINCULO: FazendaComVinculo = {
  ...fazendaDoCliente(10),
  municipio: undefined,
  uf: undefined,
  ativa: true,
};

function abrirMeuDia(cenario: CenarioDaCentral = {}) {
  return abrirComoPapel('consultor', '/meu-dia', { flags: CENTRAL_COMPLETA, ...cenario });
}

async function cartaoDosRiscos(): Promise<HTMLElement> {
  const titulo = await screen.findByRole('heading', { name: 'Clientes em risco' });
  const cartao = titulo.closest('section');
  if (cartao === null) throw new Error('O cartão de clientes em risco sumiu.');
  return cartao;
}

describe('D-624 · T-100 · cartão Clientes em risco', () => {
  it('mostra no máximo 4 clientes, os de pior saúde primeiro', async () => {
    abrirMeuDia({
      carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: FAZENDAS_EM_RISCO },
      resumoDaCarteira: RESUMO_EM_RISCO,
    });
    const cartao = await cartaoDosRiscos();

    expect(await within(cartao).findByText('Cliente nota 10')).toBeTruthy();
    for (const nota of [20, 30, 40]) {
      expect(within(cartao).getByText(`Cliente nota ${String(nota)}`)).toBeTruthy();
    }
    expect(within(cartao).queryByText('Cliente nota 50')).toBeNull();
    expect(within(cartao).getByRole('link', { name: 'Carteira' }).getAttribute('href')).toBe('/carteira');
  });

  it('DESIGN.md §13 · carregando, avisa que a saúde dos clientes está chegando', async () => {
    abrirMeuDia({
      leitorDaCarteira: {
        lerFazendasComVinculo: () => Promise.resolve({ ok: true, valor: [FAZENDA_COM_VINCULO] }),
        lerResumoDaCarteira: () => new Promise(() => undefined),
      },
    });
    const cartao = await cartaoDosRiscos();

    expect(within(cartao).getByText('Carregando a saúde dos clientes…')).toBeTruthy();
    expect(within(cartao).queryByText('Nenhum cliente em risco.')).toBeNull();
  });

  it('DESIGN.md §13 · se a leitura falha, explica e Tentar de novo lê outra vez', async () => {
    let semSinal = true;
    abrirMeuDia({
      leitorDaCarteira: {
        lerFazendasComVinculo: () => Promise.resolve({ ok: true, valor: [FAZENDA_COM_VINCULO] }),
        lerResumoDaCarteira: () =>
          Promise.resolve(
            semSinal ? { ok: false, erro: { codigo: 'sem_conexao' } } : { ok: true, valor: RESUMO_EM_RISCO },
          ),
      },
    });
    const cartao = await cartaoDosRiscos();

    expect((await within(cartao).findByRole('alert')).textContent).toContain('Sem sinal');
    expect(within(cartao).queryByText('Nenhum cliente em risco.')).toBeNull();

    semSinal = false;
    fireEvent.click(within(cartao).getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => {
      expect(within(cartao).getByText('Cliente nota 10')).toBeTruthy();
    });
  });
});
