import type { Resultado, Visita } from '@central/dominio';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirComoPapel,
  CENTRAL_COMPLETA,
  CHAVE_DE_ENTREGA_DE_TESTE,
  CONSULTOR_DE_TESTE,
} from '../../../app/cenarioDeTeste';
import type {
  EntregaDoRelatorioDaVisita,
  FalhaDoRelatorio,
  PedidoDoRelatorio,
  RelatorioEntregue,
} from '../../entrega/portas.ts';

const VISITA_CONCLUIDA: Visita = {
  id: 'visita-2',
  fazendaId: 'fazenda-exemplo',
  versao: 4,
  consultorId: CONSULTOR_DE_TESTE.usuarioId,
  dia: '2026-12-01',
  hora: '07:30:00',
  objetivo: 'Visita mensal',
  situacao: 'concluida',
  roteiro: [{ item: 'Aguadas', resposta: 'ok', observacao: '' }],
  kmInicial: 100,
  kmFinal: 160,
  checkinEm: '2026-12-01T11:00:00Z',
  checkoutEm: '2026-12-01T19:00:00Z',
  relatorio: 'Aguadas boas. Reforçar o sal mineral no retiro 2.',
  motivo: null,
};

type Resposta = Resultado<RelatorioEntregue, FalhaDoRelatorio>;

function criarRelatorio(resposta: Promise<Resposta>, jaEntregue: RelatorioEntregue | null = null) {
  const pedidos: PedidoDoRelatorio[] = [];
  const porta: EntregaDoRelatorioDaVisita = {
    ler: () => Promise.resolve(sucesso(jaEntregue)),
    entregar: (pedido) => {
      pedidos.push(pedido);
      return resposta;
    },
  };
  return { porta, pedidos };
}

function abrir(relatorio: EntregaDoRelatorioDaVisita) {
  return abrirComoPapel('consultor', '/visitas/visita-2/relatorio', {
    flags: CENTRAL_COMPLETA,
    gestao: { visitas: [VISITA_CONCLUIDA] },
    relatorioDaVisita: relatorio,
  });
}

describe('T-105 · D-317 · D-173 · entregar o relatório da visita', () => {
  it('entrega pelo botão, passa por "Gerando o PDF…" e mostra "Entregue" sem o aviso antigo', async () => {
    let responder: (resposta: Resposta) => void = () => undefined;
    const pendente = new Promise<Resposta>((resolver) => {
      responder = resolver;
    });
    const { porta, pedidos } = criarRelatorio(pendente);
    abrir(porta);
    const entregar = await screen.findByRole('button', { name: 'Entregar relatório' });
    expect(screen.queryByText(/PDF ainda não/)).toBeNull();
    expect(screen.queryByText(/ainda não estão ligados/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Comentário para o cliente (opcional)'), {
      target: { value: 'Qualquer dúvida, me chame.' },
    });
    fireEvent.click(entregar);
    expect(await screen.findByText('Gerando o PDF…')).toBeTruthy();
    responder(sucesso({ versao: 1, entregueEm: '2026-12-02T15:00:00Z' }));
    expect(await screen.findByText('Entregue 02/12 · v1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Entregar de novo' })).toBeTruthy();
    expect(pedidos).toEqual([
      {
        fazendaId: 'fazenda-exemplo',
        visitaId: 'visita-2',
        comentario: 'Qualquer dúvida, me chame.',
        entregaId: CHAVE_DE_ENTREGA_DE_TESTE,
      },
    ]);
  });

  it('relatório já entregue abre mostrando a versão entregue', async () => {
    const { porta } = criarRelatorio(Promise.resolve(falha({ codigo: 'falha_no_servidor' })), {
      versao: 2,
      entregueEm: '2026-12-01T20:00:00Z',
    });
    abrir(porta);
    expect(await screen.findByText('Entregue 01/12 · v2')).toBeTruthy();
  });

  it('visita sem check-out sincronizado não é entregue e o motivo aparece', async () => {
    const { porta } = criarRelatorio(Promise.resolve(falha({ codigo: 'visita_sem_checkout' })));
    abrir(porta);
    fireEvent.click(await screen.findByRole('button', { name: 'Entregar relatório' }));
    expect(await screen.findByText(/ainda não tem check-out sincronizado/)).toBeTruthy();
    expect(screen.queryByText(/^Entregue/)).toBeNull();
  });

  it('relatório alterado e não salvo pede para salvar antes de entregar', async () => {
    const { porta } = criarRelatorio(Promise.resolve(falha({ codigo: 'falha_no_servidor' })));
    abrir(porta);
    await screen.findByRole('button', { name: 'Entregar relatório' });
    fireEvent.change(screen.getByLabelText('Texto do relatório'), { target: { value: 'Texto novo' } });
    const salvarAntes = screen.getByRole('button', { name: 'Salve o relatório para entregar' });
    expect(salvarAntes.hasAttribute('disabled')).toBe(true);
  });
});
