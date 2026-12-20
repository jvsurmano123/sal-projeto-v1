import type { CasosDeUsoDoCampo, CofreDoCampo } from '@central/aplicacao';
import { criarCofreDoCampoEmMemoria } from '@central/aplicacao/testes';
import { VERSAO_DA_REGRA_DO_CAMPO, VERSAO_DO_PAYLOAD_DO_CAMPO, falha, sucesso } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';
import { criarCampoDeTeste, IDS_DO_CAMPO as I } from '../testes/renderizarNoCampo.tsx';

const OUTRO_AUTOR = '01900000-0000-4000-8018-000000000099';
const ID_A = '01900000-0000-7000-9000-0000000000aa';
const ID_B = '01900000-0000-7000-9000-0000000000bb';
function lerTema(): string {
  for (const relativo of ['../../packages/ui/src/tema.css', 'packages/ui/src/tema.css']) {
    try {
      return readFileSync(resolve(process.cwd(), relativo), 'utf8');
    } catch {
      // tenta o próximo caminho conforme o diretório de execução do Vitest
    }
  }
  return '';
}
const TEMA = lerTema();

type ItemDeTeste = {
  readonly id: string;
  readonly situacao: 'recusado' | 'aguardando_envio';
  readonly autorId?: string;
};

async function cofreCom(...itens: ReadonlyArray<ItemDeTeste>): Promise<CofreDoCampo> {
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.guardarPacote(pacoteDoCampoDeTeste({ versoes: {} }));
  for (const { id, situacao, autorId = I.usuario } of itens) {
    await cofre.enfileirar({
      fazendaId: I.fazenda,
      autorId,
      hoje: HOJE_NO_CAMPO,
      decisao: 'pode',
      situacao,
      erro: situacao === 'recusado' ? { codigo: 'produto_pronto_insuficiente', campo: null } : null,
      enviadoEm: situacao === 'recusado' ? '2026-12-03T14:05:00.000Z' : null,
      lancamento: {
        id,
        fazendaId: I.fazenda,
        diaFato: HOJE_NO_CAMPO,
        registradoEm: '2026-12-03T14:00:00.000Z',
        payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
        regraVersao: VERSAO_DA_REGRA_DO_CAMPO,
        versoesConhecidas: {},
        tipo: 'distribuicao',
        payload: {
          cochoId: I.cochoBuriti,
          loteId: I.loteGarrotes,
          suplementoId: I.mineral,
          sacos: 6,
          instrucaoSacos: 1,
          modo: 'hoje',
          detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
        },
      },
    });
  }
  return cofre;
}

type Ajustes = {
  readonly online?: boolean;
  readonly campo?: Partial<Pick<CasosDeUsoDoCampo, 'descartarDoCampo' | 'sincronizarCampo'>>;
};

function abrirPendencias(cofre: CofreDoCampo, { online = false, campo: ajustes }: Ajustes = {}) {
  const { campo, enviados } = criarCampoDeTeste({
    cofre,
    perfil: 'admin',
    pacote: pacoteDoCampoDeTeste({ versoes: {} }),
    online,
  });
  const roteador = createMemoryRouter(rotasDoCampo(), { initialEntries: [`/campo/${I.fazenda}/pendencias`] });
  const tela = render(
    <ProvedorDoCampo campo={{ ...campo, ...ajustes }}>
      <RouterProvider router={roteador} />
    </ProvedorDoCampo>,
  );
  return { ...tela, enviados };
}

function pxDoEspacamento(classe: string, prefixo: 'h' | 'min-h'): number {
  const rem = Number(/--spacing:\s*([\d.]+)rem/.exec(TEMA)?.[1]);
  const passos = Number(new RegExp(`\\b${prefixo}-(\\d+)\\b`).exec(classe)?.[1]);
  return passos * rem * 16;
}

async function abrirDialogo(): Promise<HTMLDialogElement> {
  const gatilho = (await screen.findAllByRole('button', { name: 'Descartar lançamento' }))[0];
  gatilho?.focus();
  if (gatilho !== undefined) fireEvent.click(gatilho);
  return screen.findByRole('alertdialog', { name: 'Descartar este lançamento?' });
}

describe('T-592 · pendências: envio de fila de outra pessoa, bloco fixo e descarte acessível', () => {
  it('com sinal, Enviar agora aparece e sincroniza mesmo quando a fila é só de outra pessoa', async () => {
    const cofre = await cofreCom({ id: ID_A, situacao: 'aguardando_envio', autorId: OUTRO_AUTOR });
    let chamadas = 0;
    abrirPendencias(cofre, {
      online: true,
      campo: {
        sincronizarCampo: () => {
          chamadas += 1;
          return Promise.resolve(sucesso(null));
        },
      },
    });
    const botao = await screen.findByRole('button', { name: 'Enviar agora' });
    expect(pxDoEspacamento(botao.className, 'h')).toBe(64);
    const secao = await screen.findByRole('region', { name: /Lançamentos de/ });
    expect(within(secao).queryAllByRole('button')).toEqual([]);
    await waitFor(() => {
      expect(chamadas).toBeGreaterThanOrEqual(1);
    });
    const antes = chamadas;
    fireEvent.click(botao);
    await waitFor(() => {
      expect(chamadas).toBe(antes + 1);
    });
  });

  it('sem sinal, a fila de outra pessoa mostra o aviso neutro com tokens offline e sem botão', async () => {
    const cofre = await cofreCom({ id: ID_A, situacao: 'aguardando_envio', autorId: OUTRO_AUTOR });
    abrirPendencias(cofre);
    const aviso = await screen.findByText('Tudo guardado. Enviamos sozinhos quando o sinal voltar.');
    expect(aviso.className).toContain('border border-status-offline bg-status-offline-soft');
    expect(aviso.className).toContain('text-status-offline');
    expect(aviso.className).toContain('text-base');
    expect(TEMA).toMatch(/--status-offline:\s*#4f4a43/);
    expect(TEMA).toMatch(/--status-offline-soft:\s*#e6e3dd/);
    expect(screen.queryByRole('button', { name: 'Enviar agora' })).toBeNull();
  });

  it('cabeçalho e T-501 ficam no mesmo bloco fixo e a raiz recebe a folga do topo medida', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    document.documentElement.style.scrollPaddingTop = '4px';
    const cofre = await cofreCom({ id: ID_A, situacao: 'aguardando_envio' });
    const tela = abrirPendencias(cofre);
    const faixa = await screen.findByText(/Sem sinal · 1 no aparelho/);
    const bloco = faixa.closest('.sticky');
    expect(bloco?.textContent).toContain('Pendências de envio');
    expect(bloco?.className).toContain('sticky top-0 z-20');
    expect(screen.queryByText('Sem sinal: envia sozinho quando conectar')).toBeNull();
    expect(document.documentElement.style.scrollPaddingTop).toBe('0px');
    tela.unmount();
    expect(document.documentElement.style.scrollPaddingTop).toBe('4px');
    document.documentElement.style.scrollPaddingTop = '';
    vi.unstubAllGlobals();
  });

  it('diálogo prende o foco entre Cancelar e Descartar, Esc cancela, trava a rolagem e devolve o foco ao gatilho', async () => {
    const cofre = await cofreCom({ id: ID_A, situacao: 'recusado' });
    abrirPendencias(cofre);
    const dialogo = await abrirDialogo();
    const cancelar = within(dialogo).getByRole('button', { name: 'Cancelar' });
    const descartar = within(dialogo).getByRole('button', { name: 'Descartar' });
    expect(pxDoEspacamento(cancelar.className, 'min-h')).toBe(56);
    expect(pxDoEspacamento(descartar.className, 'min-h')).toBe(56);
    expect(cancelar.parentElement?.className).toContain('flex-col gap-2');
    expect(cancelar.parentElement?.className).not.toContain('flex-col-reverse');
    expect(document.activeElement).toBe(cancelar);
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(dialogo, { key: 'Tab' });
    expect(document.activeElement).toBe(descartar);
    fireEvent.keyDown(dialogo, { key: 'Tab' });
    expect(document.activeElement).toBe(cancelar);
    fireEvent.keyDown(dialogo, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(descartar);
    fireEvent.keyDown(dialogo, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Descartar lançamento' }));
  });

  it('confirmar aguarda o descarte, anuncia em aria-live e foca o título quando o cartão some', async () => {
    const cofre = await cofreCom({ id: ID_A, situacao: 'recusado' });
    abrirPendencias(cofre);
    const dialogo = await abrirDialogo();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Descartar' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(0);
    });
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    await waitFor(() => {
      expect(screen.getByText('Lançamento descartado')).toBeTruthy();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(document.getElementById('titulo-tela'));
    });
    expect(document.body.style.overflow).toBe('');
  });

  it('falha no descarte não anuncia sucesso e mantém o lançamento no aparelho', async () => {
    const cofre = await cofreCom({ id: ID_A, situacao: 'recusado' });
    abrirPendencias(cofre, {
      campo: { descartarDoCampo: () => Promise.resolve(falha({ codigo: 'nao_encontrado' })) },
    });
    const dialogo = await abrirDialogo();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    expect(screen.getByText('Esse lançamento já não está no aparelho.')).toBeTruthy();
    expect(screen.queryByText('Lançamento descartado')).toBeNull();
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('dois descartes seguidos trocam o nó do anúncio para o leitor de tela repetir a mensagem', async () => {
    const cofre = await cofreCom({ id: ID_A, situacao: 'recusado' }, { id: ID_B, situacao: 'recusado' });
    abrirPendencias(cofre);
    const regiao = () => document.querySelector<HTMLElement>('p.sr-only[role="status"]');
    let dialogo = await abrirDialogo();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => {
      expect(regiao()?.textContent).toBe('Lançamento descartado');
    });
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Descartar lançamento' })).toHaveLength(1);
    });
    const primeiroAnuncio = regiao()?.querySelector('span');
    dialogo = await abrirDialogo();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Descartar' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(0);
    });
    await waitFor(() => {
      expect(regiao()?.textContent).toBe('Lançamento descartado');
    });
    expect(regiao()?.querySelector('span')).not.toBe(primeiroAnuncio);
  });
});
