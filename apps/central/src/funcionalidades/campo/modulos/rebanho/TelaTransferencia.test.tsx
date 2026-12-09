import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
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

const PASTO_NOVO = '00000000-0000-4000-8003-000000000009';
const LOTE_NO_IPE = '00000000-0000-4000-8005-000000000009';
const LINHA_NO_IPE = '00000000-0000-4000-8006-000000000009';

function pacoteComPastoNovo() {
  const base = pacoteDoCampoDeTeste({ versoes: {} });
  const modelo = base.lotes[1]?.composicao[0];
  if (modelo === undefined) throw new Error('lote de teste');
  return {
    ...base,
    pastos: [...base.pastos, { id: PASTO_NOVO, nome: 'Capim Novo', retiroId: I.retiroNorte, areaHa: 30 }],
    vedacoes: [{ pastoId: PASTO_NOVO, inicio: '2026-11-01', fim: '2026-12-15', motivo: 'reforma' }],
    lotes: [
      ...base.lotes,
      {
        id: LOTE_NO_IPE,
        codigo: null,
        nome: 'Garrotes 19',
        pastoId: I.pastoIpe,
        ativo: true,
        composicao: [{ ...modelo, id: LINHA_NO_IPE, cabecas: 380 }],
      },
    ],
  };
}

function escolherOrigem(nome: string) {
  fireEvent.click(screen.getByRole('radio', { name: new RegExp(nome) }));
  clicar('Continuar');
}

describe('T-543 · transferência', () => {
  it('D-967 · vaqueiro move o lote entre dois pastos do mesmo retiro e a transferência vai direto', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/transferencia`, perfil: 'vaqueiro' });
    await esperarTela('Transferência');
    expect(botao('Escolha o lote')).toBeTruthy();
    escolherOrigem('Garrotes · 100 cab');
    expect(botao('Escolha o pasto de destino')).toBeTruthy();
    preencher('Pasto do destino 1', I.pastoIpe);
    clicar('Revisar transferência');
    expect(screen.getByText('Vai direto, sem aprovação')).toBeTruthy();
    expect(screen.queryByText('Precisa de aprovação')).toBeNull();
    clicar('Salvar transferência');
    await filaDoAparelho(cofre);
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.lancamento.tipo).toBe('transferencia');
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      destinos: [
        {
          pastoId: I.pastoIpe,
          juntarComLoteId: null,
          novoNome: 'Garrotes',
          linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
        },
      ],
    });
  });

  it('D-967 · entre retiros, a mesma transferência continua pedindo aprovação', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `${BASE}/transferencia`, perfil: 'vaqueiro' });
    await esperarTela('Transferência');
    escolherOrigem('Garrotes · 100 cab');
    fireEvent.click(screen.getByRole('radio', { name: 'Outro retiro (o capataz de lá aprova)' }));
    preencher('Pasto do destino 1', I.pastoSul);
    clicar('Revisar transferência');
    expect(screen.getByText('Precisa de aprovação')).toBeTruthy();
    expect(screen.queryByText('Vai direto, sem aprovação')).toBeNull();
    clicar('Pedir transferência');
    expect(await screen.findByText('Aguardando aprovação')).toBeTruthy();
    const fila = await filaDoAparelho(cofre);
    expect(fila[0]?.lancamento.payload).toMatchObject({ destinos: [{ pastoId: I.pastoSul }] });
  });

  it('admin divide entre dois pastos: junta num, cria lote novo no vedado e avisa', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${BASE}/transferencia`,
      perfil: 'admin',
      pacote: pacoteComPastoNovo(),
    });
    await esperarTela('Transferência');
    escolherOrigem('Garrotes · 100 cab');
    fireEvent.click(screen.getByRole('radio', { name: /Dividir entre vários pastos/ }));
    preencher('Pasto do destino 1', I.pastoIpe);
    preencher('Quantos vão para o destino 1', '60');
    expect(screen.getByText(/Já tem: Garrotes 19 · 380 cab/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Juntar lotes' })).toBeTruthy();
    clicar('Adicionar outro pasto');
    preencher('Pasto do destino 2', PASTO_NOVO);
    preencher('Quantos vão para o destino 2', '40');
    expect(screen.getByText('Pasto vedado até 15/12')).toBeTruthy();
    preencher('Nome do lote no destino', 'Garrotes 24-B');
    expect(screen.getByText('100 de 100 ✓')).toBeTruthy();
    clicar('Revisar transferência');
    expect(screen.queryByText('Precisa de aprovação')).toBeNull();
    clicar('Salvar transferência');
    expect(await screen.findByText('Salva no aparelho')).toBeTruthy();
    const fila = await filaDoAparelho(cofre);
    expect(fila).toHaveLength(1);
    expect(fila[0]?.lancamento.payload).toEqual({
      loteId: I.loteGarrotes,
      destinos: [
        {
          pastoId: I.pastoIpe,
          juntarComLoteId: LOTE_NO_IPE,
          novoNome: null,
          linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 60 }],
        },
        {
          pastoId: PASTO_NOVO,
          juntarComLoteId: null,
          novoNome: 'Garrotes 24-B',
          linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 40 }],
        },
      ],
    });
  });

  it('bloqueia a divisão que passa do lote', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `${BASE}/transferencia`,
      perfil: 'admin',
      pacote: pacoteComPastoNovo(),
    });
    await esperarTela('Transferência');
    escolherOrigem('Garrotes · 100 cab');
    fireEvent.click(screen.getByRole('radio', { name: /Dividir entre vários pastos/ }));
    preencher('Pasto do destino 1', I.pastoIpe);
    preencher('Quantos vão para o destino 1', '101');
    expect(botao('A soma passa do lote')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'A soma passa do lote' }));
    expect(screen.getByText('Para onde vai o gado?')).toBeTruthy();
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(0);
  });
});
