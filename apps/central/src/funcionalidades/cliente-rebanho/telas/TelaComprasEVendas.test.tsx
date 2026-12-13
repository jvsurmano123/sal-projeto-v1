import type { DadosDeComprasEVendasDaTelaDeRebanho, OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const BASE = '/fazendas/fazenda-exemplo';

function operacao(id: string, ano: string, documento: string): OperacaoDeAnimaisDaTelaDeRebanho {
  return {
    id,
    data: `05/10/${ano}`,
    ano,
    mes: 'out',
    tipo: 'Compra',
    lote: 'Garrotes',
    cabecas: 120,
    pesoMedioKg: 210,
    precoArroba: 321,
    precoPorAnimal: 2241,
    frete: 1501,
    comissao: 701,
    documento,
    aprovada: 'sim',
  };
}

function pagina(podeVerReais: 'sim' | 'nao') {
  const conteudo: DadosDeComprasEVendasDaTelaDeRebanho = {
    podeVerReais,
    periodos: [
      { ano: '2026', rotulo: '2026 · todos os retiros' },
      { ano: '2025', rotulo: '2025 · todos os retiros' },
      { ano: null, rotulo: 'Todos os anos' },
    ],
    meses: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    operacoes: [operacao('o26', '2026', 'GTA 2026'), operacao('o25', '2025', 'GTA 2025')],
  };
  return {
    ...paginaDoClienteDeExemplo,
    rebanho: {
      ...paginaDoClienteDeExemplo.rebanho,
      comprasEVendas: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo })),
    },
  };
}

function abrir(podeVerReais: 'sim' | 'nao') {
  abrirComoPapel('consultor', `${BASE}/compras-e-vendas`, {
    flags: CENTRAL_COMPLETA,
    paginaDoCliente: pagina(podeVerReais),
  });
}

describe('T-216 · compras e vendas: período que filtra e R$ só para quem vê (D-054, D-716)', () => {
  it('o período começa no ano mais recente e troca as linhas de verdade', async () => {
    abrir('sim');
    expect(await screen.findByText('GTA 2026')).toBeTruthy();
    expect(screen.queryByText('GTA 2025')).toBeNull();
    fireEvent.change(screen.getByLabelText('Período'), { target: { value: '2025' } });
    expect(await screen.findByText('GTA 2025')).toBeTruthy();
    expect(screen.queryByText('GTA 2026')).toBeNull();
    fireEvent.change(screen.getByLabelText('Período'), { target: { value: '' } });
    expect(await screen.findByText('GTA 2026')).toBeTruthy();
    expect(screen.getByText('GTA 2025')).toBeTruthy();
  });

  it('quem vê R$ vê preço, frete e comissão', async () => {
    abrir('sim');
    expect(await screen.findByRole('columnheader', { name: /R\$\/@/ })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Frete/ })).toBeTruthy();
    expect(screen.getByText('Preço médio por animal')).toBeTruthy();
  });

  it('quem não vê R$ não vê as colunas nem os indicadores de valor', async () => {
    abrir('nao');
    expect(await screen.findByText('GTA 2026')).toBeTruthy();
    for (const titulo of [/R\$\/@/, /R\$\/cab/, /Frete/, /Comissão/]) {
      expect(screen.queryByRole('columnheader', { name: titulo })).toBeNull();
    }
    expect(screen.queryByText('Preço médio por animal')).toBeNull();
    expect(screen.queryByText(/1\.501|2\.241/)).toBeNull();
    expect(screen.getByText(/Valores em R\$ não aparecem para o seu papel/)).toBeTruthy();
  });
});
