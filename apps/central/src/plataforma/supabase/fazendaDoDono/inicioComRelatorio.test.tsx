import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirFazendaComBanco, type RespostasDeTeste } from './bancoDaFazendaDeTeste.ts';
import { linhasDasEntregasDeTeste, RELATORIO_ENTREGUE } from './relatoriosEntreguesDeTeste.ts';

configure({ asyncUtilTimeout: 5_000 });

const PAPEIS: ReadonlyArray<PapelDaPessoaNaFazenda> = ['dono_cliente', 'admin', 'gerente'];
const VAZIO = 'O relatório aparece aqui depois da próxima visita.';
const VISITA_CONCLUIDA = {
  visita: [{ id: 'v1', relatorio: 'Texto ainda não entregue', dia: '2026-12-21', consultor_id: 'consultora' }],
};
const FORA_DO_ALCANCE = ['visita', 'relatorio_da_visita', 'evento_foto'];

function abrir(papel: PapelDaPessoaNaFazenda, respostas: RespostasDeTeste) {
  return abrirFazendaComBanco({ papel, trecho: 'inicio', respostas });
}

function tabelasLidas(pedidos: ReadonlyArray<URL>) {
  return pedidos.map(({ pathname }) => pathname.split('/').at(-1));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(PAPEIS)('SAA-267 · placar 19 · Início para %s', (papel) => {
  it('antes da entrega mostra o vazio e nem pede a visita ao servidor', async () => {
    const { pedidos } = abrir(papel, VISITA_CONCLUIDA);
    expect(await screen.findByText(VAZIO)).toBeTruthy();
    expect(screen.queryByText('Texto ainda não entregue')).toBeNull();
    expect(screen.queryByText('Comentários da consultora')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ler relatório' })).toBeNull();
    expect(tabelasLidas(pedidos).filter((tabela) => FORA_DO_ALCANCE.includes(tabela ?? ''))).toEqual([]);
  });

  it('depois da entrega mostra o resumo, as ações na situação atual e o relatório', async () => {
    abrir(papel, {
      ...linhasDasEntregasDeTeste([{ id: 'e1', visitaId: 'v1', colunas: { relatorio: RELATORIO_ENTREGUE } }]),
      acao_do_plano: [
        { id: 'boia', prazo: '2026-12-24', situacao: 'feita' },
        { id: 'cocho', prazo: '2026-12-20', situacao: 'aberta' },
      ],
    });
    expect(await screen.findByText(RELATORIO_ENTREGUE.resumo)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Última visita · 21/12 · Ana Prado' })).toBeTruthy();
    const [boia, cocho] = within(screen.getByRole('list', { name: 'O que combinamos' })).getAllByRole('listitem');
    expect(boia?.textContent).toBe('Consertar a boiaMarta Reis · até 24/12Feita, a conferir');
    expect(cocho?.textContent).toBe('Limpar o cochoJoão Lima · até 20/12Vencida');
    expect(screen.getByRole('button', { name: 'Ler relatório' })).toBeTruthy();
  });
});

describe('SAA-267 · placar 19 · entrega antiga e PDF', () => {
  it('servidor sem a coluna do relatório abre o Início e ainda baixa o PDF', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:pdf', revokeObjectURL: () => undefined }));
    const baixou = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { pedidos } = abrir('admin', linhasDasEntregasDeTeste([{ id: 'e1', visitaId: 'v1' }]));
    expect(await screen.findByText('O resumo desta visita está no PDF.')).toBeTruthy();
    expect(screen.queryByText('Nenhuma ação combinada nesta visita.')).toBeNull();
    const daEntrega = pedidos.find(({ pathname }) => pathname.endsWith('/entrega'));
    expect(daEntrega?.searchParams.get('select')).toBe('*');
    fireEvent.click(screen.getByRole('button', { name: 'Ler relatório' }));
    await waitFor(() => {
      expect(baixou).toHaveBeenCalledOnce();
    });
    await waitFor(() => {
      expect(tabelasLidas(pedidos)).toContain('marcar_entrega_lida');
    });
  });
});
