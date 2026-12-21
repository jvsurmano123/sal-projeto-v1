import type { CofreDoCampo } from '@central/aplicacao';
import { HOJE_NO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';

const TEMA = readFileSync(resolve(process.cwd(), '../../packages/ui/src/tema.css'), 'utf8');
const ESPACO = Number(/--spacing:\s*([\d.]+)rem/.exec(TEMA)?.[1]) * 16;
const altura = ({ className }: HTMLElement) => Number(/(?:^|\s)(?:min-)?h-(\d+)/.exec(className)?.[1]) * ESPACO;

async function abrirComRecusados(quantos = 1) {
  const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, online: true });
  for (let n = 0; n < quantos; n += 1)
    await cofre.enfileirar({
      fazendaId: I.fazenda,
      autorId: I.usuario,
      hoje: HOJE_NO_CAMPO,
      decisao: 'pode',
      situacao: 'recusado',
      erro: null,
      enviadoEm: null,
      lancamento: lancamentoDeTeste({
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
      }),
    });
  return cofre;
}

async function abrirDialogo(posicao = 0) {
  const gatilho = await waitFor(() => {
    const botao = screen.getAllByRole('button', { name: 'Descartar lançamento' })[posicao];
    if (botao === undefined) throw new Error('Cartão recusado fora da tela.');
    return botao;
  });
  fireEvent.click(gatilho);
  const dialogo = screen.getByRole('alertdialog', { name: 'Descartar este lançamento?' });
  const [cancelar, descartar] = ['Cancelar', 'Descartar'].map((name) => within(dialogo).getByRole('button', { name }));
  if (cancelar === undefined || descartar === undefined) throw new Error('Diálogo sem as duas ações.');
  return { gatilho, dialogo, cancelar, descartar };
}
function tocar(botao: HTMLElement, ms = 500) {
  fireEvent(botao, Object.defineProperty(createEvent.click(botao), 'timeStamp', { value: performance.now() + ms }));
}
const fechou = (foco = document.getElementById('titulo-tela')) =>
  waitFor(() => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect([document.activeElement, document.body.style.overflow]).toEqual([foco, '']);
  });

describe('T-592 parte 2 · Descarte acessível', () => {
  it('foca Cancelar, prende o Tab e cancela por botão, Esc, Voltar e véu sem descartar', async () => {
    const cofre = await abrirComRecusados();
    expect(altura(await screen.findByRole('button', { name: 'Enviar agora' }))).toBe(64);
    const { gatilho, dialogo, cancelar, descartar } = await abrirDialogo();
    expect([altura(cancelar), altura(descartar)]).toEqual([56, 56]);
    expect(descartar.querySelector('svg')).not.toBeNull();
    expect(dialogo.textContent).toContain('6 sacos');
    expect(document.getElementById(dialogo.getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/desfazer/);
    expect([document.activeElement, document.body.style.overflow]).toEqual([cancelar, 'hidden']);
    for (const [shiftKey, alvo] of [
      [false, descartar],
      [false, cancelar],
      [true, descartar],
      [true, cancelar],
    ] as const) {
      fireEvent.keyDown(document.activeElement ?? dialogo, { key: 'Tab', shiftKey });
      expect(document.activeElement).toBe(alvo);
    }
    fireEvent.click(cancelar);
    await fechou(gatilho);
    const saidas = [
      (alvo: HTMLElement) => fireEvent.keyDown(alvo, { key: 'Escape' }),
      (alvo: HTMLElement) => fireEvent(alvo, new Event('cancel', { cancelable: true })),
      (alvo: HTMLElement) => fireEvent.click(alvo),
    ];
    for (const sair of saidas) {
      const aberto = await abrirDialogo();
      sair(aberto.dialogo);
      await fechou(aberto.gatilho);
    }
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('não descarta com toques repetidos do gesto que abriu o diálogo', async () => {
    const cofre = await abrirComRecusados();
    const { gatilho, cancelar, descartar } = await abrirDialogo();
    for (const ms of [0, 400, 800]) tocar(descartar, ms);
    fireEvent.click(cancelar);
    await fechou(gatilho);
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it.each<[string, (cofre: CofreDoCampo) => unknown]>([
    ['Esse lançamento já não está no aparelho.', (cofre) => vi.spyOn(cofre, 'lerFila').mockResolvedValueOnce([])],
    [
      'Não deu para descartar. Tente de novo.',
      (cofre) => vi.spyOn(cofre, 'descartar').mockRejectedValueOnce(new Error()),
    ],
  ])('na falha mostra "%s" e devolve o foco ao gatilho', async (mensagem, falhar) => {
    const cofre = await abrirComRecusados();
    const { gatilho, descartar } = await abrirDialogo();
    falhar(cofre);
    tocar(descartar);
    await fechou(gatilho);
    expect(screen.getByText(mensagem).closest('[role="status"]')?.className).not.toContain('sr-only');
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('segura o diálogo enquanto descarta e foca o título mesmo antes de o cartão sumir', async () => {
    let liberar: () => void = () => undefined;
    const pendente = new Promise<void>((pronto) => {
      liberar = pronto;
    });
    const apagar = vi.spyOn(await abrirComRecusados(), 'descartar').mockReturnValue(pendente);
    const { dialogo, descartar } = await abrirDialogo();
    tocar(descartar);
    tocar(descartar, 1000);
    fireEvent.keyDown(dialogo, { key: 'Escape' });
    await waitFor(() => {
      expect(apagar).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('alertdialog')).toBe(dialogo);
    liberar();
    await fechou();
  });

  it('dois descartes seguidos esvaziam a fila e renovam o nó do aria-live', async () => {
    const cofre = await abrirComRecusados(2);
    const anuncios: HTMLElement[] = [];
    const [primeiro] = await cofre.lerFila(I.fazenda);
    for (const restantes of [[primeiro], []]) {
      tocar((await abrirDialogo(restantes.length)).descartar);
      await fechou();
      anuncios.push(screen.getByText('Lançamento descartado'));
      await waitFor(() => {
        expect(screen.queryAllByRole('button', { name: 'Descartar lançamento' })).toHaveLength(restantes.length);
      });
      expect(await cofre.lerFila(I.fazenda)).toEqual(restantes);
    }
    expect(anuncios[1]?.closest('[aria-live="polite"]')).not.toBeNull();
    expect(anuncios[1]).not.toBe(anuncios[0]);
  });
});
