import { falha, sucesso, TAMANHO_DA_PAGINA_DA_BUSCA } from '@central/dominio';
import { act, configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { ConsultorReal } from '../portas.ts';
import type { PedidoDaBusca, ResultadoDeBusca } from '../tipos.ts';

configure({ asyncUtilTimeout: 5_000 });

const ROTULO = 'Buscar cliente, fazenda, lote, pasto, entrega ou documento';

const TOTAL = TAMANHO_DA_PAGINA_DA_BUSCA + 2;

const TODOS: ReadonlyArray<ResultadoDeBusca> = Array.from({ length: TOTAL }, (_, posicao) => ({
  id: `l${String(posicao + 1)}`,
  tipo: 'lote',
  titulo: `Lote Aroeira ${String(posicao + 1)}`,
  contexto: 'Fazenda Aroeira · L-0001',
  fazendaId: 'f1',
}));

const ENTREGA: ResultadoDeBusca = {
  id: 'e1',
  tipo: 'entrega',
  titulo: 'Capacidade de suporte 2027',
  contexto: 'Fazenda Aroeira · v1 · entregue 12/01/2027',
  fazendaId: 'f1',
};

function naoUsado() {
  return Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }));
}

function consultorReal(lerBusca: ConsultorReal['leitores']['lerBusca']): ConsultorReal {
  return {
    leitores: {
      lerDespesas: naoUsado,
      lerBusca,
      lerNotificacoes: naoUsado,
      lerCadastroDeClientes: naoUsado,
      lerImplantacao: naoUsado,
      lerPerfil: naoUsado,
      lerTrilha: naoUsado,
      lerPrevisaoDeNucleo: naoUsado,
    },
    comandos: {
      enviarDespesa: naoUsado,
      enviarAnexoDaDespesa: naoUsado,
      enviarMesDasDespesas: naoUsado,
      gerarRelatorioDeReembolso: naoUsado,
      enviarClienteNovo: naoUsado,
      enviarImplantacao: naoUsado,
      enviarPasto: naoUsado,
      marcarAvisosComoLidos: naoUsado,
      concluirArtigoDaTrilha: naoUsado,
      abrirFazenda: naoUsado,
      conviteDeAdmin: { convidarPorEmail: naoUsado, criarSemEmail: naoUsado },
    },
  };
}

function servidor() {
  return vi.fn((pedido: PedidoDaBusca) => {
    const achados = [...TODOS, ENTREGA].filter((resultado) => pedido.tipos.includes(resultado.tipo));
    return Promise.resolve(
      sucesso({
        origem: 'banco' as const,
        total: achados.length,
        resultados: achados.slice(pedido.deslocamento, pedido.deslocamento + TAMANHO_DA_PAGINA_DA_BUSCA),
      }),
    );
  });
}

async function abrir(lerBusca: ConsultorReal['leitores']['lerBusca']) {
  abrirComoPapel('consultor', '/busca', { flags: CENTRAL_COMPLETA, consultor: consultorReal(lerBusca) });
  await screen.findByRole('heading', { level: 1, name: 'Busca' });
}

function digitar(valor: string) {
  fireEvent.change(screen.getByLabelText(ROTULO), { target: { value: valor } });
}

function mudarConexao(conexao: 'online' | 'offline') {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => conexao === 'online' });
  act(() => {
    window.dispatchEvent(new Event(conexao));
  });
}

afterEach(() => {
  mudarConexao('online');
});

describe('T-111 · D-658 · busca global no servidor', () => {
  it('não chama o servidor com menos de 2 letras', async () => {
    const lerBusca = servidor();
    await abrir(lerBusca);
    digitar('a');
    expect(screen.getByText('Digite pelo menos 2 letras para buscar.')).toBeTruthy();
    await new Promise((resolver) => {
      setTimeout(resolver, 400);
    });
    expect(lerBusca).not.toHaveBeenCalled();
  });

  it('pede ao servidor a primeira página com o termo e todos os tipos, e carrega mais pelo deslocamento', async () => {
    const lerBusca = servidor();
    await abrir(lerBusca);
    digitar('  aroeira ');
    expect(await screen.findByText('Lote Aroeira 1')).toBeTruthy();
    expect(lerBusca).toHaveBeenLastCalledWith({
      termo: 'aroeira',
      tipos: ['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'],
      deslocamento: 0,
    });
    expect(screen.getByText(`${String(TOTAL + 1)} resultado(s)`)).toBeTruthy();
    expect(screen.getByText(`Mostrando ${String(TAMANHO_DA_PAGINA_DA_BUSCA)} de ${String(TOTAL + 1)}`)).toBeTruthy();
    expect(screen.queryByText(`Lote Aroeira ${String(TOTAL)}`)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }));
    expect(await screen.findByText(`Lote Aroeira ${String(TOTAL)}`)).toBeTruthy();
    expect(lerBusca).toHaveBeenLastCalledWith(expect.objectContaining({ deslocamento: TAMANHO_DA_PAGINA_DA_BUSCA }));
    expect(screen.getByText('Capacidade de suporte 2027')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('o filtro de tipo vai para o servidor e o resultado abre a página da fazenda', async () => {
    const lerBusca = servidor();
    await abrir(lerBusca);
    digitar('capacidade');
    await screen.findByText('Lote Aroeira 1');
    fireEvent.click(screen.getByRole('button', { name: 'Entregas' }));
    const link = await screen.findByRole('link', { name: /Capacidade de suporte 2027/ });
    expect(link.getAttribute('href')).toBe('/fazendas/f1');
    expect(lerBusca).toHaveBeenLastCalledWith({ termo: 'capacidade', tipos: ['entrega'], deslocamento: 0 });
    expect(screen.queryByText('Lote Aroeira 1')).toBeNull();
  });

  it('offline avisa que a busca precisa de internet e não chama o servidor', async () => {
    const lerBusca = servidor();
    await abrir(lerBusca);
    mudarConexao('offline');
    digitar('aroeira');
    expect(screen.getByText('Offline · a busca precisa de internet')).toBeTruthy();
    await new Promise((resolver) => {
      setTimeout(resolver, 400);
    });
    expect(lerBusca).not.toHaveBeenCalled();
    mudarConexao('online');
    expect(await screen.findByText('Lote Aroeira 1')).toBeTruthy();
  });

  it('falha do servidor mostra o erro com o caminho de tentar de novo', async () => {
    const lerBusca = vi.fn(() => Promise.resolve(falha({ codigo: 'falha_no_servidor' })));
    await abrir(lerBusca);
    digitar('aroeira');
    expect(await screen.findByText('O servidor não respondeu')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => {
      expect(lerBusca).toHaveBeenCalledTimes(2);
    });
  });
});
