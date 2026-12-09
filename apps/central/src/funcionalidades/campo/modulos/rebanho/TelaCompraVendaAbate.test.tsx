import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  BASE,
  botao,
  clicar,
  esperarTela,
  filaDoAparelho,
  I,
  preencher,
  renderizarNoCampo,
} from './auxiliaresDoRebanhoTeste.tsx';

describe('T-545 · compra, venda e abate', () => {
  it('gerente vê que a venda precisa de aprovação e a fila guarda a decisão', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/compra-venda-abate`, perfil: 'gerente' });
    await esperarTela('Compra, venda e abate');
    expect(screen.getByText('vão para a aprovação do admin ou do dono')).toBeTruthy();
    preencher('Lote', I.loteGarrotes);
    expect(botao('Informe quantos saíram')).toBeTruthy();
    preencher('Garrote Nelore · há 100 cab', '30');
    clicar('Enviar para aprovação');
    expect(await screen.findByText(/Precisa de aprovação: o gestor vai conferir/)).toBeTruthy();
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.decisao).toBe('pode_com_aprovacao');
    expect(fila[0]?.lancamento.tipo).toBe('venda');
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 30 }],
      pesoVivoKg: null,
      gta: null,
    });
  });

  it('admin não vê o aviso de aprovação e lança o abate com o romaneio', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/compra-venda-abate`, perfil: 'admin' });
    await esperarTela('Compra, venda e abate');
    expect(screen.queryByText('vão para a aprovação do admin ou do dono')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Abate' }));
    preencher('Lote', I.loteGarrotes);
    preencher('Garrote Nelore · há 100 cab', '10');
    expect(botao('Informe o peso vivo')).toBeTruthy();
    preencher('Peso vivo total', '5000');
    preencher('Peso de carcaça', '5200');
    expect(botao('Carcaça precisa ser menor que o peso vivo')).toBeTruthy();
    preencher('Peso de carcaça', '2700');
    expect(screen.getByText('54,0%')).toBeTruthy();
    preencher('GTA (opcional)', 'GTA-123');
    clicar('Salvar abate');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila[0]?.decisao).toBe('pode');
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
      pesoVivoKg: 5000,
      pesoCarcacaKg: 2700,
      gta: 'GTA-123',
    });
  });

  it('bloqueia a venda acima do lote e mostra o erro na linha', async () => {
    await renderizarNoCampo({ caminho: `${BASE}/compra-venda-abate`, perfil: 'admin' });
    await esperarTela('Compra, venda e abate');
    preencher('Lote', I.loteGarrotes);
    preencher('Garrote Nelore · há 100 cab', '101');
    expect(botao('Quantidade acima do lote')).toBeTruthy();
    expect(screen.getByText('Passa do lote: só há 100 cabeças.')).toBeTruthy();
  });

  it('compra cria lote novo no pasto com a idade convertida em era', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/compra-venda-abate`, perfil: 'admin' });
    await esperarTela('Compra, venda e abate');
    fireEvent.click(screen.getByRole('tab', { name: 'Compra' }));
    preencher('Pasto de destino', I.pastoIpe);
    expect(botao('Dê um nome ao lote novo')).toBeTruthy();
    preencher('Nome do lote novo', 'Compra Dez');
    preencher('Categoria', I.garrote);
    preencher('Raça', I.nelore);
    preencher('Quantos chegaram', '86');
    preencher('Idade média', '18');
    clicar('Salvar compra');
    await screen.findByText('Salvo no aparelho');
    const fila = await filaDoAparelho(cofre);
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: null,
      novoNome: 'Compra Dez',
      pastoId: I.pastoIpe,
      linhas: [
        {
          categoriaId: I.garrote,
          sexo: 'macho',
          era: '2025-06-01',
          racaId: I.nelore,
          racaFazendaId: null,
          cabecas: 86,
          pesoMedioKg: null,
        },
      ],
      gta: null,
    });
  });
});
