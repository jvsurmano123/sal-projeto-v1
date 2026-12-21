import type {
  DadosDoConsolidadoDaTelaDeVisao,
  GravadorDoPbc,
  PedidoDaNotaDoPbcDaTelaDeVisao,
  PedidoDoPbcEmPdfDaTelaDeVisao,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const BASE = '/fazendas/fazenda-exemplo';

async function abrirTela(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

function abrirPbcComGravador(
  ajustes: { readonly recusaDaNota?: string; readonly consolidado?: DadosDoConsolidadoDaTelaDeVisao } = {},
) {
  const notas: PedidoDaNotaDoPbcDaTelaDeVisao[] = [];
  const pdfs: PedidoDoPbcEmPdfDaTelaDeVisao[] = [];
  const gravacaoDoPbc: GravadorDoPbc = {
    registrarNota: (pedido) => {
      notas.push(pedido);
      if (ajustes.recusaDaNota !== undefined) return Promise.resolve(falha({ codigo: ajustes.recusaDaNota }));
      return Promise.resolve(
        sucesso({
          id: 'nota-nova',
          visibilidade: pedido.visibilidade,
          texto: pedido.texto,
          autor: 'Consultora de Teste',
          data: '10/12/2026',
        }),
      );
    },
    exportarPdf: (pedido) => {
      pdfs.push(pedido);
      return Promise.resolve(sucesso({ nome: 'pbc-fazenda-exemplo-2026-12-10.pdf', pdfEmBase64: btoa('PDF') }));
    },
  };
  const consolidado = ajustes.consolidado;
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    visao: {
      ...paginaDoClienteDeExemplo.visao,
      pbc: async (fazenda: string) => {
        await new Promise((pronto) => setTimeout(pronto, 300));
        return paginaDoClienteDeExemplo.visao.pbc(fazenda);
      },
      gravacaoDoPbc,
      ...(consolidado === undefined
        ? {}
        : { consolidado: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: consolidado })) }),
    },
  };
  abrirComoPapel('consultor', `${BASE}/pbc`, { paginaDoCliente });
  return { notas, pdfs };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('T-200 e T-201 · telas da aba Visão com dados de exemplo', () => {
  it('T-200 · ver como o cliente esconde índice, visões internas, nota privada e R$, e volta', async () => {
    await abrirTela('pbc', 'Visão · PBC');
    expect(screen.getByText(/Índice de execução/)).toBeTruthy();
    expect(screen.getByText('Custo real')).toBeTruthy();
    expect(screen.getByText(/Mortalidade: gerente novo/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver como o cliente' }));

    expect(screen.queryByText(/Índice de execução/)).toBeNull();
    expect(screen.queryByText('Visões internas')).toBeNull();
    expect(screen.queryByText(/Mortalidade: gerente novo/)).toBeNull();
    expect(screen.queryByText('Custo real')).toBeNull();
    expect(screen.getByText('Suplemento distribuído')).toBeTruthy();
    expect(screen.getByText(/Consumo × PAN: retiro Mata/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Voltar à visão da equipe' }));
    expect(screen.getByText(/Índice de execução/)).toBeTruthy();
  });

  it('T-200 · D-167 · comparar com a entrada mostra o antes × depois e explica a linha de base sem simular', async () => {
    await abrirTela('pbc', 'Visão · PBC');
    expect(screen.queryByText(/Antes × depois/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Comparar com a entrada' }));

    expect(screen.getByText(/Antes × depois · linha de base/)).toBeTruthy();
    expect(screen.getByText('▲ +35%')).toBeTruthy();
    expect(screen.getByText(/3 primeiros meses depois da implantação/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Como é calculado/ })).toBeNull();
  });

  it('T-200 · sem o gravador do banco não há botão de nota nem de PDF: nada é simulado', async () => {
    await abrirTela('pbc', 'Visão · PBC');
    expect(screen.queryByRole('button', { name: '+ Nova nota' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar PDF' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Lotação: abrir o detalhamento' }));
    const gaveta = screen.getByRole('dialog');
    expect(within(gaveta).getByRole('table', { name: 'Lotação por pasto' })).toBeTruthy();
    expect(within(gaveta).queryByRole('button', { name: 'Salvar nota' })).toBeNull();
    expect(screen.queryByText('Indisponível')).toBeNull();
  });

  it('T-201 · linha do tempo: o chip de alertas filtra o feed e o período recalcula os totais', async () => {
    await abrirTela('linha-do-tempo', 'Linha do tempo da fazenda');
    expect(screen.getByRole('button', { name: 'Todos · 8' })).toBeTruthy();
    expect(screen.getByText(/Pesagem · Lote 07/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Alertas · 2' }));
    expect(screen.queryByText(/Pesagem · Lote 07/)).toBeNull();

    fireEvent.change(screen.getByLabelText('Período'), { target: { value: '7' } });
    expect(screen.getByRole('button', { name: 'Alertas · 1' })).toBeTruthy();
  });
});

describe('D-165 · D-162 · notas do PBC gravadas no banco', () => {
  it('a nota privada salva aparece para a equipe e some na visão do cliente; a pública aparece para o dono', async () => {
    const { notas } = abrirPbcComGravador();
    fireEvent.click(await screen.findByRole('button', { name: '+ Nova nota' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.change(within(gaveta).getByLabelText('Nota sobre este indicador'), {
      target: { value: 'Transferir o lote 07 quando sair a vedação.' },
    });
    fireEvent.click(within(gaveta).getByRole('radio', { name: /Privada/ }));
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Salvar nota' }));

    expect(await screen.findByText('Transferir o lote 07 quando sair a vedação.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(notas).toEqual([
      {
        fazendaId: 'fazenda-exemplo',
        indicador: null,
        texto: 'Transferir o lote 07 quando sair a vedação.',
        visibilidade: 'privada',
      },
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Ver como o cliente' }));
    expect(screen.queryByText('Transferir o lote 07 quando sair a vedação.')).toBeNull();
    expect(screen.getByText(/Consumo × PAN: retiro Mata/)).toBeTruthy();
  });

  it('a nota escrita na gaveta da lotação vai com o indicador da lotação', async () => {
    const { notas } = abrirPbcComGravador();
    fireEvent.click(await screen.findByRole('button', { name: 'Lotação: abrir o detalhamento' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.change(within(gaveta).getByLabelText('Nota sobre este indicador'), {
      target: { value: 'Lotação voltou para a meta.' },
    });
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Salvar nota' }));
    expect(await screen.findByText('Lotação voltou para a meta.')).toBeTruthy();
    expect(notas[0]).toMatchObject({ indicador: 'lotacao', visibilidade: 'publica' });
  });

  it('o servidor recusa quem não é da equipe Máxima: a gaveta fica aberta e explica', async () => {
    abrirPbcComGravador({ recusaDaNota: 'acao_fora_do_perfil' });
    fireEvent.click(await screen.findByRole('button', { name: '+ Nova nota' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.change(within(gaveta).getByLabelText('Nota sobre este indicador'), { target: { value: 'Nota.' } });
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Salvar nota' }));
    expect((await within(gaveta).findByRole('alert')).textContent).toBe(
      'Só a equipe Máxima vinculada à fazenda escreve nota no PBC.',
    );
  });
});

describe('D-160 · exportar o PBC em PDF pelo servidor', () => {
  it('a tela pede o PDF ao servidor com a visão escolhida e baixa o arquivo devolvido', async () => {
    const criar = vi.fn<(arquivo: Blob) => string>(() => 'blob:pbc');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: criar, revokeObjectURL: vi.fn() }));
    const clicar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { pdfs } = abrirPbcComGravador();
    // O botão de visão já aparece durante a leitura; o de PDF só existe com o PBC carregado.
    expect(await screen.findByRole('heading', { level: 2, name: 'Visão · PBC' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Exportar PDF' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver como o cliente' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Baixar PDF' }));

    await vi.waitFor(() => {
      expect(clicar).toHaveBeenCalledTimes(1);
    });
    expect(pdfs.map(({ fazendaId, visao }) => ({ fazendaId, visao }))).toEqual([
      { fazendaId: 'fazenda-exemplo', visao: 'cliente' },
    ]);
    const link = clicar.mock.contexts[0];
    expect(link instanceof HTMLAnchorElement && link.download).toBe('pbc-fazenda-exemplo-2026-12-10.pdf');
    expect(await criar.mock.calls[0]?.[0].text()).toBe('PDF');
  });
});

describe('D-1029 · consolidado do cliente com várias fazendas', () => {
  const CONSOLIDADO: DadosDoConsolidadoDaTelaDeVisao = {
    cliente: 'Agropecuária Exemplo',
    fazendas: 3,
    foraDoConsolidado: null,
    totais: [
      { rotulo: 'Cabeças', valor: '1.800', unidade: 'cab', detalhe: null, tom: 'neutro' },
      {
        rotulo: 'Lotação ponderada',
        valor: '0,96',
        unidade: 'UA/ha',
        detalhe: '2 de 3 fazendas · UA total ÷ área total',
        tom: 'neutro',
      },
    ],
    porFazenda: [
      {
        fazendaId: 'fazenda-exemplo',
        nome: 'Fazenda Exemplo',
        indice: { valor: '82', tom: 'warning' },
        alertasCriticos: { valor: '1 críticos', tom: 'danger' },
        linhaDeBase: '10/03/2026 a 09/06/2026',
        naLotacao: 'sim',
      },
      {
        fazendaId: 'confinamento',
        nome: 'Confinamento',
        indice: { valor: 'sem base', tom: 'estimado' },
        alertasCriticos: { valor: 'nenhum', tom: 'ok' },
        linhaDeBase: 'sem linha de base registrada',
        naLotacao: 'nao',
      },
    ],
  };

  it('mostra os totais somados e a tabela por fazenda; o índice some na visão do cliente (D-876)', async () => {
    abrirPbcComGravador({ consolidado: CONSOLIDADO });
    expect(await screen.findByText(/Consolidado do cliente · Agropecuária Exemplo · 3 fazendas/)).toBeTruthy();
    expect(screen.getByText('2 de 3 fazendas · UA total ÷ área total')).toBeTruthy();
    const tabela = screen.getByRole('table', { name: 'Fazendas do cliente' });
    expect(within(tabela).getByRole('columnheader', { name: 'Índice de execução' })).toBeTruthy();
    expect(within(tabela).getByText('sem linha de base registrada')).toBeTruthy();
    expect(within(tabela).getByText('sem área · fora')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver como o cliente' }));
    expect(within(tabela).queryByRole('columnheader', { name: 'Índice de execução' })).toBeNull();
  });

  it('fazenda sem acesso ao PBC fica fora e a seção diz quantas', async () => {
    abrirPbcComGravador({
      consolidado: { ...CONSOLIDADO, fazendas: 2, foraDoConsolidado: '1 fazenda sem acesso ao PBC fica fora' },
    });
    expect(await screen.findByText('1 fazenda sem acesso ao PBC fica fora')).toBeTruthy();
  });

  it('cliente com uma fazenda só não mostra o consolidado', async () => {
    abrirPbcComGravador({ consolidado: { ...CONSOLIDADO, fazendas: 1 } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Visão · PBC' })).toBeTruthy();
    expect(screen.queryByText(/Consolidado do cliente/)).toBeNull();
  });
});
