import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sucesso } from '@central/dominio';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { equipeDeExemplo } from '../../../plataforma/memoria/exemplos/gestaoDaEquipe.ts';
import type { CapacidadeEMargemDeExemplo, CustoDoCliente } from '../tiposDosCustos.ts';

const COM_CONTRATO: CustoDoCliente = {
  id: 'c1',
  cliente: 'Cliente com contrato',
  consultor: 'Consultora A',
  horasDeVisita: 4.5,
  horasDeEscritorio: 5.5,
  despesas: 170,
  repassado: 300,
  custoDoMes: 1000,
  mensalidade: 4000,
  contrato: 'cadastrado',
};

const SEM_CONTRATO: CustoDoCliente = {
  id: 'c2',
  cliente: 'Cliente sem contrato',
  consultor: 'Consultora B',
  horasDeVisita: 2,
  horasDeEscritorio: 3,
  despesas: 0,
  repassado: 0,
  custoDoMes: 400,
  mensalidade: null,
  contrato: 'nao_cadastrado',
};

const TELA: CapacidadeEMargemDeExemplo = {
  origem: 'banco',
  alcance: 'Centro-Oeste',
  periodo: 'dezembro 2026',
  carga: [{ id: 'a', nome: 'Consultora A', horas: 4.5, capacidade: 140 }],
  clientes: [COM_CONTRATO, SEM_CONTRATO],
  total: {
    rotulo: 'Centro-Oeste · 2 clientes',
    horasDeVisita: 6.5,
    horasDeEscritorio: 8.5,
    despesas: 170,
    repassado: 300,
    custoDoMes: 1400,
    mensalidade: null,
  },
};

const regiao = { lerCapacidadeEMargem: () => Promise.resolve(sucesso(TELA)) };
const regiaoComEquipe = {
  ...regiao,
  lerEquipe: () => Promise.resolve(sucesso({ ...equipeDeExemplo, origem: 'banco' as const })),
};

async function linhaDo(cliente: string) {
  const celula = await screen.findByText(cliente);
  const linha = celula.closest('tr');
  if (linha === null) throw new Error(`linha de ${cliente} não encontrada`);
  return within(linha);
}

describe('T-305 · D-973 e D-981 · custo, margem e contrato', () => {
  it('cliente sem contrato mostra "contrato não cadastrado" no custo, na mensalidade e na margem', async () => {
    abrirComoPapel('diretoria', '/diretoria/margem', { flags: CENTRAL_COMPLETA, regiao });
    const linha = await linhaDo('Cliente sem contrato');
    expect(linha.getAllByText('contrato não cadastrado')).toHaveLength(3);
  });

  it('o repassado ao cliente aparece em coluna própria e a margem usa só o custo da Máxima', async () => {
    abrirComoPapel('diretoria', '/diretoria/margem', { flags: CENTRAL_COMPLETA, regiao });
    expect(await screen.findByRole('columnheader', { name: /Repassado ao cliente/ })).toBeTruthy();
    const linha = await linhaDo('Cliente com contrato');
    expect(linha.getByText(/75%/)).toBeTruthy();
  });

  it('D-1038 · o gestor não vê o custo das horas, a mensalidade nem a margem de nenhum cliente', async () => {
    abrirComoPapel('gestor', '/gestao/capacidade', { flags: CENTRAL_COMPLETA, regiao });
    const linha = await linhaDo('Cliente sem contrato');
    expect(linha.queryAllByText('contrato não cadastrado')).toHaveLength(0);
    expect(screen.queryByRole('columnheader', { name: /Custo do mês/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Margem/ })).toBeNull();
  });

  it('D-1038 · a diretoria técnica não vê o custo das horas na capacidade', async () => {
    abrirComoPapel('diretoria_tecnica', '/gestao/capacidade', { flags: CENTRAL_COMPLETA, regiao });
    const linha = await linhaDo('Cliente sem contrato');
    expect(linha.queryAllByText('contrato não cadastrado')).toHaveLength(0);
    expect(screen.queryByRole('columnheader', { name: /Custo do mês/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Margem/ })).toBeNull();
  });

  it('D-1038 · a diretoria técnica recebe recusa na margem por cliente', async () => {
    abrirComoPapel('diretoria_tecnica', '/diretoria/margem', { flags: CENTRAL_COMPLETA, regiao });
    expect(await screen.findByText(/só da diretoria/i)).toBeTruthy();
    expect(screen.queryByText('Cliente com contrato')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Margem/ })).toBeNull();
  });

  it('D-1038 · a diretoria técnica não vê o custo-hora na gaveta do consultor', async () => {
    abrirComoPapel('diretoria_tecnica', '/gestao/equipe', {
      flags: CENTRAL_COMPLETA,
      regiao: regiaoComEquipe,
      canalDaGestao: { definirCapacidadeECustoHora: () => Promise.resolve(sucesso(null)) },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    expect(await screen.findByText('Capacidade-alvo (h/mês)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Gravar capacidade' })).toBeTruthy();
    expect(screen.queryByText('Custo-hora (R$/h) · só diretoria')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Gravar custo-hora' })).toBeNull();
  });
});
