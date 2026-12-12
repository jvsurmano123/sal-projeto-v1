import { falha, sucesso, type ProcedimentoOperacional } from '@central/dominio';
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirCentral } from '../../app/cenarioDeTeste';
import { ProvedorDeCasosDeUso } from '../../app/ProvedorDeCasosDeUso';
import { BotaoDeAjudaDaTela } from './BotaoDeAjudaDaTela.tsx';
import type { Densidade } from './BlocosDoPop.tsx';
import type { LeitorDaAjuda } from './portas.ts';

configure({ asyncUtilTimeout: 5_000 });

function pop(codigo: string, extra: Partial<ProcedimentoOperacional>): ProcedimentoOperacional {
  return {
    codigo,
    titulo: `Título ${codigo}`,
    blocos: [{ tipo: 'texto', texto: 'Para que serve.' }],
    moduloDoCampo: 'Estoque',
    quemVe: [],
    midia: '',
    vinculo: '',
    ...extra,
  };
}

const POP_DAS_DESPESAS = pop('POP-21', {
  titulo: 'Lançar uma despesa',
  telas: ['/despesas', '/fazenda/:fazendaId/despesas'],
  blocos: [
    { tipo: 'texto', texto: 'Use para despesa de visita.' },
    { tipo: 'passo', texto: 'Tire a foto do recibo.', foto: '' },
    { tipo: 'atencao', texto: 'Sem foto, o reembolso não sai.' },
    { tipo: 'passo', texto: 'Informe o valor.', foto: '' },
  ],
});

const POP_DA_AGENDA = pop('POP-22', { titulo: 'Montar a agenda', telas: ['/agenda'] });

const POP_SO_DA_EQUIPE = pop('POP-23', {
  titulo: 'Conferir o repasse',
  telas: ['/fazenda/:fazendaId/despesas'],
  quemVe: ['Consultor'],
});

function leitorCom(pops: ReadonlyArray<ProcedimentoOperacional>): LeitorDaAjuda {
  return { lerPopsPublicados: vi.fn(() => Promise.resolve(sucesso({ versao: 3, pops }))) };
}

function abrirBotao(ajuda: LeitorDaAjuda, rota: string, densidade: Densidade = 'escritorio') {
  const { casosDeUso } = abrirCentral({ ajuda });
  cleanup();
  render(
    <ProvedorDeCasosDeUso casosDeUso={casosDeUso}>
      <MemoryRouter initialEntries={[rota]}>
        <BotaoDeAjudaDaTela densidade={densidade} />
      </MemoryRouter>
    </ProvedorDeCasosDeUso>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ajuda desta tela' }));
  return screen.getByRole('dialog', { name: 'Como fazer nesta tela' });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('E15 · D-961 · D-802 · o "?" abre o POP publicado da tela', () => {
  it('mostra título, referência e os blocos do POP da rota, e só ele', async () => {
    const painel = within(abrirBotao(leitorCom([POP_DAS_DESPESAS, POP_DA_AGENDA]), '/despesas'));
    expect(await painel.findByRole('heading', { level: 3, name: 'Lançar uma despesa' })).toBeTruthy();
    expect(painel.getByText('POP-21 · versão 3')).toBeTruthy();
    expect(painel.getByText('Tire a foto do recibo.')).toBeTruthy();
    expect(painel.getByText('Sem foto, o reembolso não sai.')).toBeTruthy();
    expect(painel.getByText('Passo 2:', { exact: false })).toBeTruthy();
    expect(painel.queryByText('Montar a agenda')).toBeNull();
    expect(painel.getByRole('link', { name: 'Abrir a central de ajuda' }).getAttribute('href')).toBe('/ajuda');
  });

  it('sem POP publicado para a rota, mostra a mensagem de vazio', async () => {
    const painel = within(abrirBotao(leitorCom([POP_DA_AGENDA]), '/agenda/roteiro'));
    expect(await painel.findByText('Ainda sem passo a passo para esta tela')).toBeTruthy();
  });

  it('na casca da fazenda, casa o parâmetro da rota e esconde o POP só da equipe Máxima', async () => {
    const painel = within(
      abrirBotao(leitorCom([POP_DAS_DESPESAS, POP_SO_DA_EQUIPE]), '/fazenda/serra-dourada/despesas'),
    );
    expect(await painel.findByRole('heading', { level: 3, name: 'Lançar uma despesa' })).toBeTruthy();
    expect(painel.queryByText('Conferir o repasse')).toBeNull();
    expect(painel.getByRole('link', { name: 'Abrir a central de ajuda' }).getAttribute('href')).toBe(
      '/fazenda/serra-dourada/ajuda',
    );
  });

  it('no campo, leva ao "Como fazer" da fazenda', async () => {
    const campo = pop('POP-24', { titulo: 'Fazer a batida', telas: ['/campo/:fazendaId/batida'] });
    const painel = within(abrirBotao(leitorCom([campo]), '/campo/f1/batida', 'campo'));
    expect(await painel.findByRole('heading', { level: 3, name: 'Fazer a batida' })).toBeTruthy();
    expect(painel.getByRole('link', { name: 'Ver todos os “Como fazer”' }).getAttribute('href')).toBe(
      '/campo/f1/como-fazer',
    );
  });

  it('sem internet, avisa que o passo a passo precisa de internet (D-602)', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const painel = within(abrirBotao(leitorCom([POP_DAS_DESPESAS]), '/despesas'));
    expect(await painel.findByText('O passo a passo precisa de internet.')).toBeTruthy();
  });

  it('se a leitura falha, mostra o erro e tenta de novo', async () => {
    const ler = vi
      .fn<LeitorDaAjuda['lerPopsPublicados']>()
      .mockResolvedValueOnce(falha({ codigo: 'falha_no_servidor' }))
      .mockResolvedValue(sucesso({ versao: 3, pops: [POP_DAS_DESPESAS] }));
    const painel = within(abrirBotao({ lerPopsPublicados: ler }, '/despesas'));
    fireEvent.click(await painel.findByRole('button', { name: 'Tentar de novo' }));
    expect(await painel.findByRole('heading', { level: 3, name: 'Lançar uma despesa' })).toBeTruthy();
  });

  it('fechar a gaveta devolve o foco ao "?"', async () => {
    const painel = within(abrirBotao(leitorCom([POP_DAS_DESPESAS]), '/despesas'));
    await painel.findByRole('heading', { level: 3, name: 'Lançar uma despesa' });
    fireEvent.click(painel.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ajuda desta tela' }));
  });
});
