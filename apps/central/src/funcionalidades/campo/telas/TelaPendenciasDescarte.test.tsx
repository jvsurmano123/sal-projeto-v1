import { criarLancarNoCampo, type CasosDeUsoDoCampo, type CofreDoCampo } from '@central/aplicacao';
import { AGORA_NO_CAMPO, criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes';
import { falha, sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';
import { criarCampoDeTeste, IDS_DO_CAMPO as I } from '../testes/renderizarNoCampo.tsx';
const OUTRO = '01900000-0000-4000-8018-000000000099';
const FATO: FatoDoCampo = { tipo: 'distribuicao', payload: { cochoId: I.cochoBuriti, loteId: I.loteGarrotes, suplementoId: I.mineral, sacos: 6, instrucaoSacos: 1, modo: 'hoje', detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null } } };
const PACOTE = pacoteDoCampoDeTeste({ versoes: {} });
async function filaCom(quantos: number, autorId: string = I.usuario, situacao: 'aguardando_envio' | 'recusado' = 'aguardando_envio'): Promise<CofreDoCampo> {
  const cofre = criarCofreDoCampoEmMemoria(); await cofre.guardarPacote(PACOTE);
  let n = 0;
  const lancar = criarLancarNoCampo({ cofre, relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO), ids: { gerar: () => `01900000-0000-7000-9000-${String((n += 1)).padStart(12, '0')}` } });
  for (let i = 0; i < quantos; i += 1) expect((await lancar({ usuario: { ...usuarioDoCampo('admin'), id: autorId }, autorNome: 'Operador', fazendaId: I.fazenda, diaFato: HOJE_NO_CAMPO, fato: FATO })).ok).toBe(true);
  if (situacao === 'recusado') await cofre.marcar((await cofre.lerFila(I.fazenda)).map(({ lancamento }) => ({ id: lancamento.id, situacao: 'recusado' as const, erro: null, enviadoEm: '2026-12-03T14:05:00.000Z' })));
  return cofre;
}
type Ajustes = Partial<Pick<CasosDeUsoDoCampo, 'descartarDoCampo' | 'sincronizarCampo'>>;
function abrir(cofre: CofreDoCampo, { online = false, ...ajustes }: Ajustes & { readonly online?: boolean } = {}) {
  const { campo } = criarCampoDeTeste({ cofre, perfil: 'admin', pacote: PACOTE, online }); const roteador = createMemoryRouter(rotasDoCampo(), { initialEntries: [`/campo/${I.fazenda}/pendencias`] });
  return render(<ProvedorDoCampo campo={{ ...campo, ...ajustes }}><RouterProvider router={roteador} /></ProvedorDoCampo>);
}
describe('T-592 · envio, bloco fixo e descarte acessível', () => {
  it('com sinal, Enviando… usa aria e Enviar agora dispara sincronizar', async () => {
    let chamadas = 0, liberar: (() => void) | undefined;
    abrir(await filaCom(1, OUTRO), { online: true, sincronizarCampo: () => { chamadas += 1; return chamadas > 1 ? Promise.resolve(sucesso(null)) : new Promise((resolve) => { liberar = () => { resolve(sucesso(null)); }; }); } });
    const enviando = await screen.findByRole('button', { name: 'Enviando…' });
    expect([enviando.getAttribute('aria-disabled'), enviando.getAttribute('aria-busy'), enviando.hasAttribute('disabled')]).toEqual(['true', 'true', false]);
    fireEvent.click(enviando); liberar?.();
    const botao = await screen.findByRole('button', { name: 'Enviar agora' });
    fireEvent.click(botao);
    await waitFor(() => { expect(chamadas).toBe(2); });
    expect(within(await screen.findByRole('region', { name: /Lançamentos de/ })).queryAllByRole('button')).toEqual([]);
  });
  it('sem sinal mostra aviso neutro sem botão e um único Exportar', async () => {
    abrir(await filaCom(1));
    const aviso = await screen.findByText('Tudo guardado. Enviamos sozinhos quando o sinal voltar.'); expect(aviso.className).toContain('border-status-offline bg-status-offline-soft');
    expect(screen.queryByRole('button', { name: /Enviar agora|Sem sinal: envia/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Exportar pendências/ })).toHaveLength(1);
  });
  it('mede o bloco fixo e aplica scroll-padding-top sem ResizeObserver, inclusive no resize', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    let altura = 96;
    const retangulo = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect { return { height: this.classList.contains('sticky') ? altura : 0, width: 0, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0, toJSON: () => ({}) }; });
    document.documentElement.style.scrollPaddingTop = '4px';
    const tela = abrir(await filaCom(1));
    expect((await screen.findByText(/Sem sinal · 1 no aparelho/)).closest('.sticky')?.className).toContain('sticky top-0 z-20');
    expect(document.documentElement.style.scrollPaddingTop).toBe('96px');
    altura = 120; window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.scrollPaddingTop).toBe('120px');
    tela.unmount(); expect(document.documentElement.style.scrollPaddingTop).toBe('4px');
    document.documentElement.style.scrollPaddingTop = ''; retangulo.mockRestore(); vi.unstubAllGlobals();
  });
  it('diálogo foca Cancelar, prende Tab, Esc e véu cancelam e falha devolve foco ao gatilho', async () => {
    const cofre = await filaCom(1, I.usuario, 'recusado');
    abrir(cofre, { descartarDoCampo: () => Promise.resolve(falha({ codigo: 'nao_encontrado' })) });
    const gatilho = await screen.findByRole('button', { name: 'Descartar lançamento' });
    fireEvent.click(gatilho); const dialogo = await screen.findByRole('alertdialog', { name: 'Descartar este lançamento?' });
    const [cancelar, descartar] = [within(dialogo).getByRole('button', { name: 'Cancelar' }), within(dialogo).getByRole('button', { name: 'Descartar' })];
    expect([document.activeElement, document.body.style.overflow]).toEqual([cancelar, 'hidden']);
    fireEvent.keyDown(dialogo, { key: 'Tab' }); expect(document.activeElement).toBe(descartar);
    fireEvent.keyDown(dialogo, { key: 'Tab' }); expect(document.activeElement).toBe(cancelar);
    fireEvent.keyDown(dialogo, { key: 'Tab', shiftKey: true }); expect(document.activeElement).toBe(descartar);
    fireEvent.keyDown(dialogo, { key: 'Escape' }); await waitFor(() => { expect(screen.queryByRole('alertdialog')).toBeNull(); });
    expect([document.body.style.overflow, document.activeElement, (await cofre.lerFila(I.fazenda)).length]).toEqual(['', gatilho, 1]);
    fireEvent.click(gatilho); fireEvent.mouseDown(await screen.findByRole('alertdialog'));
    await waitFor(() => { expect(screen.queryByRole('alertdialog')).toBeNull(); });
    expect(document.activeElement).toBe(gatilho);
    fireEvent.click(gatilho);
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => { expect(screen.queryByRole('alertdialog')).toBeNull(); });
    expect(screen.getByText('Esse lançamento já não está no aparelho.')).toBeTruthy();
    expect(screen.queryByText('Lançamento descartado')).toBeNull();
    expect([document.activeElement, (await cofre.lerFila(I.fazenda)).length]).toEqual([gatilho, 1]);
  });
  it('confirmar aguarda o descarte, anuncia em aria-live e foca o título quando o cartão some', async () => {
    const cofre = await filaCom(1, I.usuario, 'recusado'); abrir(cofre);
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar lançamento' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Descartar' }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    await waitFor(() => { expect(screen.queryByRole('alertdialog')).toBeNull(); });
    expect(await screen.findByText('Lançamento descartado')).toBeTruthy(); expect([document.body.style.overflow, document.activeElement, (await cofre.lerFila(I.fazenda)).length]).toEqual(['', document.getElementById('titulo-tela'), 0]);
  });
});
