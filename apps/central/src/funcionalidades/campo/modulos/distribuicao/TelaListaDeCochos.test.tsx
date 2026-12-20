import type { CofreDoCampo } from '@central/aplicacao';
import { VERSAO_DA_REGRA_DO_CAMPO, VERSAO_DO_PAYLOAD_DO_CAMPO, type EventoDoPacote } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';
import { resumirRota } from './apoio/ResumoDaRota.tsx';

const LISTA = `/campo/${I.fazenda}/distribuicao`;

const FEITO_ANTES: EventoDoPacote = {
  id: 'feito-1',
  tipo: 'distribuicao',
  diaFato: HOJE_NO_CAMPO,
  registradoEm: '2026-12-03T11:12:00.000Z',
  autorId: I.usuario,
  situacao: 'aceito',
  payload: { cochoId: I.cochoBuriti, loteId: I.loteGarrotes, sacos: 2 },
};
const PAYLOAD = { cochoId: I.cochoBuriti, loteId: I.loteGarrotes, suplementoId: I.mineral, sacos: 6 };

async function recusarNoServidor(cofre: CofreDoCampo) {
  await cofre.enfileirar({
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'recusado',
    erro: { codigo: 'produto_pronto_insuficiente', campo: null },
    enviadoEm: '2026-12-03T14:05:00.000Z',
    lancamento: {
      id: '01900000-0000-7000-9000-0000000000ab',
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: '2026-12-03T14:00:00.000Z',
      payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
      regraVersao: VERSAO_DA_REGRA_DO_CAMPO,
      versoesConhecidas: {},
      tipo: 'distribuicao',
      payload: {
        ...PAYLOAD,
        instrucaoSacos: 1,
        modo: 'hoje',
        detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      },
    },
  });
}

describe('T-510 · lista de cochos do retiro', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('capataz com um retiro cai direto nos cochos dele, com instrução em sacos', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    expect(await screen.findByText('Cocho do Buriti')).toBeTruthy();
    expect(screen.getByText('Retiro Norte · qui 03/12', { exact: false })).toBeTruthy();
    expect(screen.getByText('1', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('Lote Garrotes · 100 cab')).toBeTruthy();
    expect(screen.getByText('PAN: 100 g/cab/dia')).toBeTruthy();
  });

  it('capataz só vê o retiro dele: o outro retiro nem aparece para trocar', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroSul] });
    expect(await screen.findByText('Nenhum cocho para hoje neste retiro')).toBeTruthy();
    expect(screen.queryByText('Cocho do Buriti')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Trocar de retiro' })).toBeNull();
  });

  it('capataz sem retiro vê o aviso em vez da lista', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [] });
    expect(await screen.findByText('Você ainda não tem retiro')).toBeTruthy();
  });

  it('admin escolhe o retiro, confirma e vê os cochos dele', async () => {
    await renderizarNoCampo({ caminho: LISTA, perfil: 'admin' });
    expect(await screen.findByText('Em qual retiro vai trabalhar hoje?')).toBeTruthy();
    expect(screen.getByText('Nada para hoje')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retiro Norte/ }));
    expect(screen.getByText('Começar no Retiro Norte?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    expect(await screen.findByText('Cocho do Buriti')).toBeTruthy();
  });

  it('só o admin vê o atalho do lançamento retroativo', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    const admin = await renderizarNoCampo({ caminho: LISTA, perfil: 'admin', retiros: [I.retiroNorte] });
    await screen.findByText('Cocho do Buriti');
    expect(screen.getByRole('link', { name: 'Lançamento retroativo' })).toBeTruthy();
    admin.unmount();
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    await screen.findByText('Cocho do Buriti');
    expect(screen.queryByRole('link', { name: 'Lançamento retroativo' })).toBeNull();
  });
  it('SAA-25a · cartão Próximo no topo com CTA >= 56px, sem repetir o cocho em A fazer', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    const proximo = await screen.findByRole('region', { name: 'Cocho do Buriti' });
    expect(within(proximo).getByRole('link', { name: /Lançar 1 saco/ }).className).toContain('min-h-14');
    expect(screen.getAllByText('Cocho do Buriti')).toHaveLength(1);
    expect(screen.getByRole('group', { name: /0 enviados, 0 no aparelho, 0 falharam, 1 falta/ })).toBeTruthy();
  });
  it('SAA-25a · Feitos hoje começa recolhido, mostra contagem e abre por botão acessível', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    const pacote = pacoteDoCampoDeTeste({ versoes: {}, eventos: [FEITO_ANTES] });
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte], pacote });
    const botao = await screen.findByRole('button', { name: /Feitos hoje · 1/ });
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(botao);
    expect(await screen.findByText(/Cocho do Buriti/)).toBeTruthy();
  });
  it('SAA-25a · resumo separa enviados, no aparelho, falhou e faltam somando o total', () => {
    expect(
      resumirRota([
        { parada: { lancamentoId: null }, situacao: null },
        { parada: { lancamentoId: 'a' }, situacao: 'aguardando_envio' },
        { parada: { lancamentoId: 'b' }, situacao: 'aceito' },
        { parada: { lancamentoId: 'd' }, situacao: 'recusado' },
      ]),
    ).toEqual({ total: 4, enviados: 1, noAparelho: 1, falharam: 1, faltam: 1 });
  });
  it('SAA-25a · recusado na fila conta como falhou, sai de faltam e "Ver o que falhou" abre sem recolher', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    const { cofre } = await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    await screen.findByRole('region', { name: 'Cocho do Buriti' });
    await recusarNoServidor(cofre);
    expect(await screen.findByRole('group', { name: /0 enviados, 0 no aparelho, 1 falhou, 0 faltam/ })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Cocho do Buriti' })).toBeNull();
    const feitos = screen.getByRole('button', { name: /Feitos hoje · 1/ });
    const ver = screen.getByRole('button', { name: 'Ver o que falhou' });
    fireEvent.click(ver);
    expect(feitos.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(ver);
    expect(feitos.getAttribute('aria-expanded')).toBe('true');
    expect(feitos.getAttribute('aria-controls')).toBe(screen.getByText(/6 sacos/).closest('div')?.id);
    expect(screen.getByRole('link', { name: /Cocho do Buriti · Garrotes/ }).className).toContain(
      'border-status-danger',
    );
  });
  it('SAA-25a · rejeitado no pacote também conta como falhou e ganha a borda de falha', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    const rejeitado: EventoDoPacote = { ...FEITO_ANTES, situacao: 'rejeitado', payload: PAYLOAD };
    const pacote = pacoteDoCampoDeTeste({ versoes: {}, eventos: [rejeitado] });
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte], pacote });
    expect(await screen.findByRole('group', { name: /0 enviados, 0 no aparelho, 1 falhou, 0 faltam/ })).toBeTruthy();
    const feitos = screen.getByRole('button', { name: /Feitos hoje · 1/ });
    expect(feitos.getAttribute('aria-controls')).toBeNull();
    fireEvent.click(feitos);
    expect(screen.getByRole('link', { name: /Cocho do Buriti · Garrotes/ }).className).toContain(
      'border-status-danger',
    );
  });
  it('SAA-25a · Próximo legível, título em fonte de texto e barra sem traço de categoria vazia', async () => {
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
    await renderizarNoCampo({ caminho: LISTA, perfil: 'capataz', retiros: [I.retiroNorte] });
    const proximo = await screen.findByRole('region', { name: 'Cocho do Buriti' });
    expect(within(proximo).getByText('Próximo').getAttribute('aria-hidden')).toBeNull();
    const titulo = within(proximo).getByRole('heading', { name: 'Cocho do Buriti' });
    expect([titulo.id === 'titulo-proximo', titulo.className]).toEqual([false, expect.stringContaining('font-body')]);
    expect(titulo.className).toContain('font-semibold');
    const resumo = screen.getByRole('region', { name: 'Resumo da rota' });
    const segmentos = Array.from(resumo.querySelector('.h-3')?.children ?? []);
    expect(segmentos.map(({ className }) => className.includes('border-l-2'))).toEqual([false]);
    expect(within(resumo).getByText('0 falharam').className).not.toContain('text-status-danger');
  });
  it('SAA-25a · resumo nunca conta a mesma falha em dois baldes', () => {
    expect(resumirRota([{ parada: { lancamentoId: null }, situacao: 'recusado' }])).toEqual({
      total: 1,
      enviados: 0,
      noAparelho: 0,
      falharam: 1,
      faltam: 0,
    });
  });
});
