import { falha, sucesso } from '@central/dominio';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA, NUCLEO_LIGADO } from '../../../app/cenarioDeTeste';
import type { PedidoDeResposta, PortasDoSuporte } from '../portas.ts';
import type { CapturaDoChamado, ChamadoDoSuporte } from '../tipos.ts';

configure({ asyncUtilTimeout: 5_000 });

const URL_DA_CAPTURA = 'https://armazenamento.test/anexos/chamado/c1/captura.jpg?token=assinado';

const ANTIGO: ChamadoDoSuporte = {
  id: 'c1',
  autorNome: 'Joana Prado',
  rota: '/fazenda/f1/estoque',
  descricao: 'O saldo do sal mineral ficou negativo depois da entrada de ontem.',
  criadoEm: '2026-12-01T12:00:00Z',
  situacao: 'aberto',
  dadosTecnicos: {
    versao: 'a1b2c3d',
    aparelho: 'Android 13 · Chrome 131',
    tela: '360x800',
    conexao: 'offline',
    ultimoErro: 'Falha ao gravar a entrada',
  },
  resposta: null,
};

const NOVO: ChamadoDoSuporte = {
  ...ANTIGO,
  id: 'c2',
  autorNome: 'Carlos Lima',
  rota: '/despesas',
  descricao: 'O botão de enviar o mês não aparece.',
  criadoEm: '2026-12-02T09:00:00Z',
  dadosTecnicos: null,
};

const RESPONDIDO: ChamadoDoSuporte = {
  ...ANTIGO,
  id: 'c3',
  autorNome: 'Paulo Reis',
  rota: '/agenda',
  descricao: 'A agenda não carregava.',
  criadoEm: '2026-11-28T10:00:00Z',
  situacao: 'respondido',
  resposta: {
    texto: 'Corrigido na versão de hoje.',
    respondidoPor: 'Ana do Suporte',
    respondidoEm: '2026-11-29T10:00:00Z',
  },
};

function suporteEmMemoria(iniciais: ReadonlyArray<ChamadoDoSuporte>) {
  let chamados = [...iniciais];
  const respostas: PedidoDeResposta[] = [];
  const capturas: Readonly<Record<string, CapturaDoChamado>> = { c1: { tipo: 'imagem', url: URL_DA_CAPTURA } };
  const suporte: PortasDoSuporte = {
    lerChamados: () => Promise.resolve(sucesso(chamados)),
    lerCaptura: (chamadoId) => Promise.resolve(sucesso(capturas[chamadoId] ?? { tipo: 'sem_captura' })),
    responderChamado: (pedido) => {
      respostas.push(pedido);
      chamados = chamados.map((chamado) =>
        chamado.id === pedido.chamadoId
          ? {
              ...chamado,
              situacao: 'respondido',
              resposta: {
                texto: pedido.resposta,
                respondidoPor: 'Ana do Suporte',
                respondidoEm: '2026-12-02T15:00:00Z',
              },
            }
          : chamado,
      );
      return Promise.resolve(sucesso(null));
    },
  };
  return { suporte, respostas };
}

function abrirComoSuporte(caminho: string, iniciais: ReadonlyArray<ChamadoDoSuporte> = [NOVO, RESPONDIDO, ANTIGO]) {
  const emMemoria = suporteEmMemoria(iniciais);
  const aberto = abrirComoPapel('suporte', caminho, { flags: CENTRAL_COMPLETA, suporte: emMemoria.suporte });
  return { ...aberto, ...emMemoria };
}

async function linhasDaFila() {
  const fila = await screen.findByRole('list', { name: 'Fila de chamados' });
  return within(fila)
    .getAllByRole('link')
    .map((linha) => linha.getAttribute('aria-label'));
}

describe('E15 · D-962 · D-999 · tela Suporte', () => {
  it('a fila começa nos abertos, do mais antigo para o mais novo, e filtra por situação', async () => {
    abrirComoSuporte('/suporte');
    expect(await screen.findByRole('heading', { level: 1, name: 'Suporte' })).toBeTruthy();
    expect((await linhasDaFila()).map((rotulo) => rotulo?.split(' em ')[0])).toEqual([
      'Abrir o chamado de Joana Prado',
      'Abrir o chamado de Carlos Lima',
    ]);
    expect(screen.getByText('3 chamados · 2 abertos')).toBeTruthy();
    expect(screen.getAllByText('Aberto')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Respondidos' }));
    expect((await linhasDaFila()).map((rotulo) => rotulo?.split(' em ')[0])).toEqual(['Abrir o chamado de Paulo Reis']);
    expect(screen.getByText('Respondido')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(await linhasDaFila()).toHaveLength(3);
  });

  it('sem chamado aberto, mostra o vazio', async () => {
    abrirComoSuporte('/suporte', [RESPONDIDO]);
    expect(await screen.findByRole('heading', { name: 'Nenhum chamado aberto' })).toBeTruthy();
  });

  it('o erro da leitura oferece Tentar de novo', async () => {
    abrirComoPapel('suporte', '/suporte', {
      flags: CENTRAL_COMPLETA,
      suporte: {
        ...suporteEmMemoria([]).suporte,
        lerChamados: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
      },
    });
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('o detalhe mostra a descrição, a captura e os dados técnicos', async () => {
    abrirComoSuporte('/suporte');
    fireEvent.click(await screen.findByRole('link', { name: /^Abrir o chamado de Joana Prado/ }));
    const gaveta = await screen.findByRole('dialog', { name: 'Chamado de Joana Prado' });
    expect(within(gaveta).getByText(ANTIGO.descricao)).toBeTruthy();
    expect((await within(gaveta).findByAltText('Captura da tela enviada no chamado')).getAttribute('src')).toBe(
      URL_DA_CAPTURA,
    );
    expect(within(gaveta).getByText('a1b2c3d')).toBeTruthy();
    expect(within(gaveta).getByText('Android 13 · Chrome 131')).toBeTruthy();
    expect(within(gaveta).getByText('360x800')).toBeTruthy();
    expect(within(gaveta).getByText('Sem sinal')).toBeTruthy();
    expect(within(gaveta).getByText('Falha ao gravar a entrada')).toBeTruthy();
  });

  it('sem captura, o detalhe diz Sem captura de tela', async () => {
    abrirComoSuporte('/suporte/c2');
    const gaveta = await screen.findByRole('dialog', { name: 'Chamado de Carlos Lima' });
    expect(await within(gaveta).findByText('Sem captura de tela.')).toBeTruthy();
    expect(within(gaveta).getByText('Sem dados técnicos.')).toBeTruthy();
  });

  it('responder exige texto, envia chamadoId e resposta, e o chamado passa a respondido', async () => {
    const { respostas } = abrirComoSuporte('/suporte/c1');
    const gaveta = await screen.findByRole('dialog', { name: 'Chamado de Joana Prado' });
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Enviar resposta' }));
    expect(await within(gaveta).findByText('Escreva a resposta antes de enviar.')).toBeTruthy();
    expect(respostas).toEqual([]);

    fireEvent.change(within(gaveta).getByLabelText('Resposta para quem reportou (obrigatória)'), {
      target: { value: '  Ajustamos o saldo. Confira de novo.  ' },
    });
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Enviar resposta' }));
    await waitFor(() => {
      expect(respostas).toHaveLength(1);
    });
    expect(respostas[0]).toMatchObject({ chamadoId: 'c1', resposta: 'Ajustamos o saldo. Confira de novo.' });
    expect(respostas[0]?.chave).toBeTruthy();
    await waitFor(() => {
      expect(within(gaveta).queryByRole('button', { name: 'Enviar resposta' })).toBeNull();
    });
    expect(within(gaveta).getByText('Ajustamos o saldo. Confira de novo.')).toBeTruthy();
    expect(within(gaveta).getByText(/^Respondido por Ana do Suporte em/)).toBeTruthy();
  });

  it('o chamado já respondido mostra a resposta e quem respondeu, sem campo', async () => {
    abrirComoSuporte('/suporte/c3');
    const gaveta = await screen.findByRole('dialog', { name: 'Chamado de Paulo Reis' });
    expect(within(gaveta).getByText('Corrigido na versão de hoje.')).toBeTruthy();
    expect(within(gaveta).queryByLabelText('Resposta para quem reportou (obrigatória)')).toBeNull();
  });
});

describe('E15 · D-999 · quem abre o Suporte', () => {
  it('quem é só suporte entra na casca e cai em /suporte, com o Suporte no menu', async () => {
    const { roteador } = abrirComoSuporte('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Suporte' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/suporte');
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Suporte' })).toBeTruthy();
    expect(within(menu).queryByRole('link', { name: 'Carteira' })).toBeNull();
  });

  it('quem é só suporte e chega pela carteira no núcleo também cai em /suporte', async () => {
    const { roteador } = abrirComoPapel('suporte', '/carteira', {
      flags: NUCLEO_LIGADO,
      suporte: suporteEmMemoria([ANTIGO]).suporte,
    });
    expect(await screen.findByRole('heading', { level: 1, name: 'Suporte' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/suporte');
  });

  it.each(['consultor', 'diretoria'] as const)('%s não vê o Suporte no menu e é negado em /suporte', async (papel) => {
    abrirComoPapel(papel, '/suporte', { flags: CENTRAL_COMPLETA, suporte: suporteEmMemoria([ANTIGO]).suporte });
    expect(
      await screen.findByRole('heading', { name: 'A fila do suporte é de quem tem o papel suporte' }),
    ).toBeTruthy();
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).queryByRole('link', { name: 'Suporte' })).toBeNull();
    expect(screen.queryByText(ANTIGO.descricao)).toBeNull();
  });
});
