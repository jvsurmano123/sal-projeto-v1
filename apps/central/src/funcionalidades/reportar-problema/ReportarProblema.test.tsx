import { CAMPOS_DOS_DADOS_TECNICOS, falha, sucesso, type Resultado } from '@central/dominio';
import { configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ReportarProblema } from './componentes/BotaoReportarProblema.tsx';
import type {
  CapturaDaTela,
  ChamadoDoUsuario,
  FalhaDoChamado,
  PedidoDaCaptura,
  PedidoDoChamado,
  PortasDoReportarProblema,
} from './portas.ts';
import { TEXTO_DO_CONSULTOR_PRIMEIRO, TEXTO_DO_SUCESSO, TEXTO_SEM_INTERNET } from './textos.ts';

configure({ asyncUtilTimeout: 5_000 });

const CAPTURA: CapturaDaTela = { jpegBase64: '/9j/4AAQSkZJRgABAQAAAQABAAD' };

const CHAMADO_RESPONDIDO: ChamadoDoUsuario = {
  id: '0190f3a2-7c4e-7a10-9b1d-0000000000c1',
  situacao: 'respondido',
  descricao: 'A tela de despesas não abre.',
  rota: '/despesas',
  abertoEm: '10/12/2026 09:00',
  resposta: 'Corrigimos: atualize o app e tente de novo.',
  respondidoEm: '11/12/2026 14:30',
};

const CHAMADO_ABERTO: ChamadoDoUsuario = {
  ...CHAMADO_RESPONDIDO,
  id: '0190f3a2-7c4e-7a10-9b1d-0000000000c2',
  situacao: 'aberto',
  descricao: 'O mapa ficou em branco.',
  resposta: null,
  respondidoEm: null,
};

type Opcoes = {
  readonly captura?: CapturaDaTela | null;
  readonly conexao?: 'online' | 'offline';
  readonly falhaAoAbrir?: FalhaDoChamado;
  readonly chamados?: ReadonlyArray<ChamadoDoUsuario>;
  readonly caminho?: string;
};

function montar(opcoes: Opcoes = {}) {
  const abertos: PedidoDoChamado[] = [];
  const capturas: PedidoDaCaptura[] = [];
  const ordem: string[] = [];
  const dialogoNaCaptura: boolean[] = [];
  let proximo = 0;
  let falhaAoAbrir = opcoes.falhaAoAbrir;
  const portas: PortasDoReportarProblema = {
    aparelho: {
      capturarTela: () => {
        dialogoNaCaptura.push(screen.queryByRole('dialog') !== null);
        return Promise.resolve(opcoes.captura === undefined ? CAPTURA : opcoes.captura);
      },
      lerDadosTecnicos: () => ({
        versao: 'abc1234',
        aparelho: 'Android 13 · Chrome 120',
        tela: '360×800',
        conexao: opcoes.conexao ?? 'online',
        ultimoErro: 'TypeError: falhou com access_token=segredo123 Bearer eyJabc.def',
      }),
    },
    canal: {
      abrir: (pedido): Promise<Resultado<null, FalhaDoChamado>> => {
        ordem.push('abrir');
        abertos.push(pedido);
        const resposta = falhaAoAbrir === undefined ? sucesso(null) : falha(falhaAoAbrir);
        falhaAoAbrir = undefined;
        return Promise.resolve(resposta);
      },
      guardarCaptura: (pedido) => {
        ordem.push('captura');
        capturas.push(pedido);
        return Promise.resolve(sucesso(null));
      },
      lerMeusChamados: () => Promise.resolve(sucesso(opcoes.chamados ?? [])),
    },
    novoId: () => {
      proximo += 1;
      return `0190f3a2-7c4e-7a10-9b1d-00000000000${String(proximo)}`;
    },
  };
  const roteador = createMemoryRouter(
    [{ path: '*', element: <ReportarProblema portas={portas} densidade="escritorio" /> }],
    {
      initialEntries: [opcoes.caminho ?? '/despesas'],
    },
  );
  render(<RouterProvider router={roteador} />);
  return { abertos, capturas, ordem, dialogoNaCaptura, roteador };
}

async function abrirPainel() {
  fireEvent.click(screen.getByRole('button', { name: 'Reportar problema' }));
  return screen.findByRole('dialog', { name: 'Reportar problema' });
}

function descrever(painel: HTMLElement, texto: string) {
  fireEvent.change(within(painel).getByLabelText('O que aconteceu?'), { target: { value: texto } });
}

describe('D-962 · E15 · reportar problema com a captura da tela', () => {
  it('tira a captura antes de abrir o painel, mostra a prévia e orienta falar com o consultor', async () => {
    const { dialogoNaCaptura } = montar();
    const painel = await abrirPainel();
    expect(dialogoNaCaptura).toEqual([false]);
    expect(within(painel).getByText(TEXTO_DO_CONSULTOR_PRIMEIRO)).toBeTruthy();
    expect(within(painel).getByRole('img', { name: 'Captura da tela que vai junto com o chamado' })).toBeTruthy();
    expect(within(painel).getByText(/Ao enviar, você concorda/u)).toBeTruthy();
  });

  it('a captura pode ser removida e o chamado é enviado sem ela, sem guardar anexo', async () => {
    const { abertos, capturas } = montar();
    const painel = await abrirPainel();
    expect(within(painel).getByText('O suporte da Máxima vai ver a captura da sua tela.')).toBeTruthy();
    fireEvent.click(within(painel).getByRole('button', { name: 'Remover captura' }));
    expect(within(painel).queryByRole('img')).toBeNull();
    expect(within(painel).queryByText('O suporte da Máxima vai ver a captura da sua tela.')).toBeNull();
    descrever(painel, 'O botão de salvar não responde.');
    fireEvent.click(within(painel).getByRole('button', { name: 'Enviar' }));
    expect(await within(painel).findByText(TEXTO_DO_SUCESSO)).toBeTruthy();
    expect(abertos).toHaveLength(1);
    expect(abertos[0]?.descricao).toBe('O botão de salvar não responde.');
    expect(abertos[0]?.rota).toBe('/despesas');
    expect(capturas).toEqual([]);
  });

  it('com a captura, abre o chamado e depois guarda o anexo com o id do chamado', async () => {
    const { abertos, capturas, ordem } = montar();
    const painel = await abrirPainel();
    descrever(painel, 'A tela travou.');
    fireEvent.click(within(painel).getByRole('button', { name: 'Enviar' }));
    expect(await within(painel).findByText(TEXTO_DO_SUCESSO)).toBeTruthy();
    expect(ordem).toEqual(['abrir', 'captura']);
    expect(capturas[0]?.chamadoId).toBe(abertos[0]?.id);
    expect(capturas[0]?.jpegBase64).toBe(CAPTURA.jpegBase64);
    expect(capturas[0]?.id).not.toBe(abertos[0]?.id);
  });

  it('os dados técnicos enviados só têm as chaves permitidas e nenhum token', async () => {
    const { abertos } = montar({ captura: null, caminho: '/despesas?token=abc' });
    const painel = await abrirPainel();
    descrever(painel, 'Erro ao abrir.');
    fireEvent.click(within(painel).getByRole('button', { name: 'Enviar' }));
    await within(painel).findByText(TEXTO_DO_SUCESSO);
    const enviado = abertos[0];
    expect(Object.keys(enviado?.dadosTecnicos ?? {})).toEqual([...CAMPOS_DOS_DADOS_TECNICOS]);
    expect(JSON.stringify(enviado)).not.toMatch(/segredo123|eyJabc|token=abc/u);
    expect(enviado?.rota).toBe('/despesas');
  });

  it('sem descrição não envia e pede o texto', async () => {
    const { abertos } = montar();
    const painel = await abrirPainel();
    fireEvent.click(within(painel).getByRole('button', { name: 'Enviar' }));
    expect(await within(painel).findByText('Descreva o problema.')).toBeTruthy();
    expect(abertos).toEqual([]);
  });

  it('sem internet avisa e não tenta enviar', async () => {
    const { abertos } = montar({ conexao: 'offline' });
    const painel = await abrirPainel();
    descrever(painel, 'Sem sinal no curral.');
    fireEvent.click(within(painel).getByRole('button', { name: 'Enviar' }));
    expect(await within(painel).findByText(TEXTO_SEM_INTERNET)).toBeTruthy();
    expect(abertos).toEqual([]);
  });

  it('na falha, "Tentar de novo" reenvia o mesmo texto com a mesma chave', async () => {
    const { abertos } = montar({ captura: null, falhaAoAbrir: { codigo: 'falha_no_servidor' } });
    const painel = await abrirPainel();
    descrever(painel, 'Deu erro.');
    fireEvent.click(within(painel).getByRole('button', { name: 'Enviar' }));
    fireEvent.click(await within(painel).findByRole('button', { name: 'Tentar de novo' }));
    expect(await within(painel).findByText(TEXTO_DO_SUCESSO)).toBeTruthy();
    expect(abertos).toHaveLength(2);
    expect(abertos[1]?.chave).toBe(abertos[0]?.chave);
    expect(abertos[1]?.descricao).toBe('Deu erro.');
  });
});

describe('D-999 · E15 · seus chamados e a resposta do suporte', () => {
  it('lista os chamados com a situação em palavra e a resposta', async () => {
    montar({ chamados: [CHAMADO_ABERTO, CHAMADO_RESPONDIDO] });
    const painel = await abrirPainel();
    expect(await within(painel).findByText('Respondido')).toBeTruthy();
    expect(within(painel).getByText('Aberto')).toBeTruthy();
    expect(within(painel).getByText('Corrigimos: atualize o app e tente de novo.')).toBeTruthy();
    expect(within(painel).getByText('Aguardando a resposta do suporte.')).toBeTruthy();
  });

  it('o endereço com ?chamado= abre o painel já no chamado, e fechar limpa o endereço', async () => {
    const { roteador } = montar({
      chamados: [CHAMADO_ABERTO, CHAMADO_RESPONDIDO],
      caminho: `/notificacoes?chamado=${CHAMADO_RESPONDIDO.id}`,
    });
    const painel = await screen.findByRole('dialog', { name: 'Reportar problema' });
    const emFoco = await within(painel).findByText('Corrigimos: atualize o app e tente de novo.');
    expect(emFoco.closest('li')?.getAttribute('aria-current')).toBe('true');
    fireEvent.click(within(painel).getByRole('button', { name: 'Fechar' }));
    expect(roteador.state.location.search).toBe('');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
