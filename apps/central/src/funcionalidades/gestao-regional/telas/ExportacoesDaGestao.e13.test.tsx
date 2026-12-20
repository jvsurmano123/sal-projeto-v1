import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sucesso } from '@central/dominio';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import type { ConsultorDaEquipe, EquipeDeExemplo, NucleoDaRegiaoDeExemplo } from '../tipos.ts';
import type { CapacidadeEMargemDeExemplo } from '../tiposDosCustos.ts';

const planilha = vi.hoisted(() => ({
  baixar: vi.fn<(nome: string, abas: ReadonlyArray<AbaDaPlanilha>) => Promise<void>>(() => Promise.resolve()),
}));

vi.mock('../../comum/exportacao/planilha.ts', async (original) => ({
  ...(await original<typeof import('../../comum/exportacao/planilha.ts')>()),
  baixarPlanilhaXlsx: planilha.baixar,
}));

const ACIMA: ConsultorDaEquipe = {
  id: 'a',
  nome: 'Consultora A',
  iniciais: 'CA',
  detalhe: '3 clientes',
  visitasFeitas: 5,
  visitasContratadas: 6,
  entregasEmDia: 4,
  entregasPrevistas: 5,
  entregasVencidas: 5,
  alertas: 2,
  clientesNoVermelho: 1,
  horas: 150,
  capacidade: 100,
  situacao: 'sobrecarga',
  visitasDaSemana: 2,
  entregasAVencer: 1,
};

const EQUIPE: EquipeDeExemplo = {
  origem: 'banco',
  regiao: 'Região X',
  periodo: 'dezembro 2026',
  clientes: 4,
  visitasAtrasadas: 0,
  entregasAlvo: null,
  entregasPercentual: null,
  clientesNoVermelho: null,
  renovacoesEm60Dias: 0,
  cargaMedia: null,
  consultoresAcimaDaCapacidade: null,
  consultores: [ACIMA, { ...ACIMA, id: 'b', nome: 'Consultor B', horas: 50, situacao: 'na_meta' }],
};

const CUSTO: CapacidadeEMargemDeExemplo = {
  origem: 'banco',
  alcance: 'Região X',
  periodo: 'dezembro 2026',
  carga: [],
  clientes: [
    {
      id: 'c1',
      cliente: 'Cliente A',
      consultor: 'Consultora A',
      horasDeVisita: 4,
      horasDeEscritorio: 6,
      despesas: 100,
      repassado: 50,
      custoDoMes: 1000,
      mensalidade: 4000,
      contrato: 'cadastrado',
    },
  ],
  total: {
    rotulo: 'Região X · 1 cliente',
    horasDeVisita: 4,
    horasDeEscritorio: 6,
    despesas: 100,
    repassado: 50,
    custoDoMes: 1000,
    mensalidade: 4000,
  },
};

const NUCLEO: NucleoDaRegiaoDeExemplo = {
  origem: 'banco',
  regiao: 'Região X',
  janela: 'dez 2026 a nov 2027',
  meses: ['dez'],
  epocas: ['aguas'],
  clientesSemPlano: 1,
  agrupamentos: {
    nucleo: [{ id: 'n1', nome: 'Núcleo Recria 40', detalhe: '2 clientes', toneladas: [3] }],
    consultor: [],
    cliente: [],
    regiao: [],
  },
};

const regiao = {
  lerEquipe: () => Promise.resolve(sucesso(EQUIPE)),
  lerNucleoDaRegiao: () => Promise.resolve(sucesso(NUCLEO)),
  lerCapacidadeEMargem: () => Promise.resolve(sucesso(CUSTO)),
};

function chamada(): { readonly nome: string; readonly abas: ReadonlyArray<AbaDaPlanilha> } {
  const ultima = planilha.baixar.mock.calls.at(-1);
  if (ultima === undefined) throw new Error('a planilha não foi gerada');
  const [nome, abas] = ultima;
  return { nome, abas };
}

function titulos(abas: ReadonlyArray<AbaDaPlanilha>) {
  return abas[0]?.colunas.map(({ titulo }) => titulo) ?? [];
}

describe('D-210 · as listas da gestão exportam dados do banco com o filtro aplicado', () => {
  beforeEach(() => {
    planilha.baixar.mockClear();
  });

  it('T-300 · a equipe do banco exporta só os consultores do filtro escolhido', async () => {
    abrirComoPapel('gestor', '/gestao/equipe', { flags: CENTRAL_COMPLETA, regiao });
    fireEvent.click(await screen.findByRole('button', { name: 'Acima da capacidade' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
    await waitFor(() => {
      expect(planilha.baixar).toHaveBeenCalledTimes(1);
    });
    const { nome, abas } = chamada();
    expect(nome).toBe('equipe-dezembro-2026.xlsx');
    expect(abas[0]?.linhas.map((linha) => linha[0])).toEqual(['Consultora A']);
    expect(await screen.findByText('Planilha gerada com os filtros aplicados.')).toBeTruthy();
  });

  it('D-1038 · T-305 · o gestor exporta só horas e despesas, sem custo do mês, mensalidade nem margem', async () => {
    abrirComoPapel('gestor', '/gestao/capacidade', { flags: CENTRAL_COMPLETA, regiao });
    await screen.findByText('Cliente A');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar planilha' }));
    await waitFor(() => {
      expect(planilha.baixar).toHaveBeenCalledTimes(1);
    });
    expect(titulos(chamada().abas).some((titulo) => /Custo do mês|Mensalidade|Margem/.test(titulo))).toBe(false);
  });

  it('D-1038 · T-305 · a diretoria técnica exporta só horas e despesas, sem custo do mês, mensalidade nem margem', async () => {
    abrirComoPapel('diretoria_tecnica', '/gestao/capacidade', { flags: CENTRAL_COMPLETA, regiao });
    await screen.findByText('Cliente A');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar planilha' }));
    await waitFor(() => {
      expect(planilha.baixar).toHaveBeenCalledTimes(1);
    });
    const { nome, abas } = chamada();
    expect(nome).toBe('horas-por-cliente-dezembro-2026.xlsx');
    expect(titulos(abas)).toContain('Horas de visita');
    expect(titulos(abas).some((titulo) => /Custo do mês|Mensalidade|Margem/.test(titulo))).toBe(false);
  });

  it('T-305 · a diretoria exporta a margem por cliente', async () => {
    abrirComoPapel('diretoria', '/diretoria/margem', { flags: CENTRAL_COMPLETA, regiao });
    await screen.findByText('Cliente A');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar planilha' }));
    await waitFor(() => {
      expect(planilha.baixar).toHaveBeenCalledTimes(1);
    });
    const { nome, abas } = chamada();
    expect(nome).toBe('margem-por-cliente-dezembro-2026.xlsx');
    expect(titulos(abas)).toContain('Margem (%)');
  });

  it('T-302 · a previsão de núcleo do banco exporta a planilha por agrupamento', async () => {
    abrirComoPapel('gestor', '/gestao/previsao-de-nucleo', { flags: CENTRAL_COMPLETA, regiao });
    await screen.findByText('Núcleo Recria 40');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar planilha' }));
    await waitFor(() => {
      expect(planilha.baixar).toHaveBeenCalledTimes(1);
    });
    const { nome, abas } = chamada();
    expect(nome).toBe('previsao-de-nucleo-dez-2026-a-nov-2027.xlsx');
    expect(abas[1]?.linhas[0]).toEqual(['Núcleo Recria 40', '2 clientes', 3, 3]);
    expect(await screen.findByText('Planilha gerada com os filtros aplicados.')).toBeTruthy();
    expect(screen.queryByText('Indisponível')).toBeNull();
  });
});
