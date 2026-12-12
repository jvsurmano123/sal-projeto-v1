import { sucesso, type ProcedimentoOperacional } from '@central/dominio';
import { configure, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { LeitorDaAjuda } from '../../ajuda-da-tela';

configure({ asyncUtilTimeout: 5_000 });

type PopDoTeste = { readonly codigo: string; readonly titulo: string; readonly modulo: string; readonly texto: string };

function pop({ codigo, titulo, modulo, texto }: PopDoTeste): ProcedimentoOperacional {
  return {
    codigo,
    titulo,
    blocos: [{ tipo: 'passo', texto, foto: '' }],
    moduloDoCampo: modulo,
    quemVe: ['Consultor'],
    midia: '',
    vinculo: '',
  };
}

const POPS = [
  pop({ codigo: 'POP-31', titulo: 'Lançar a despesa de visita', modulo: 'Estoque', texto: 'Tire a foto do recibo.' }),
  pop({ codigo: 'POP-32', titulo: 'Fabricar o proteinado', modulo: 'Batida', texto: 'Pese o núcleo.' }),
];

function ajudaCom(pops: ReadonlyArray<ProcedimentoOperacional>): LeitorDaAjuda {
  return { lerPopsPublicados: () => Promise.resolve(sucesso({ versao: 4, pops })) };
}

function abrir(ajuda?: LeitorDaAjuda) {
  return abrirComoPapel('consultor', '/ajuda', { flags: CENTRAL_COMPLETA, ...(ajuda === undefined ? {} : { ajuda }) });
}

describe('T-410 · E15 · D-961 · a ajuda do consultor lê os POPs publicados', () => {
  it('agrupa os POPs por módulo, sem o selo de exemplo, e orienta o "Reportar problema"', async () => {
    abrir(ajudaCom(POPS));
    expect(await screen.findByRole('heading', { level: 2, name: 'Batida' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Estoque' })).toBeTruthy();
    expect(screen.getByText('Fabricar o proteinado')).toBeTruthy();
    expect(screen.getByText(/Use “Reportar problema” no topo de qualquer tela/)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.queryByText(/ainda não foram escritos/)).toBeNull();
  });

  it('a busca procura também no texto dos passos', async () => {
    abrir(ajudaCom(POPS));
    fireEvent.change(await screen.findByLabelText('Buscar na ajuda'), { target: { value: 'recibo' } });
    expect(screen.getByText('Lançar a despesa de visita')).toBeTruthy();
    expect(screen.queryByText('Fabricar o proteinado')).toBeNull();
  });

  it('abrir a pergunta mostra a referência e os passos do POP', async () => {
    abrir(ajudaCom(POPS));
    const pergunta = (await screen.findByText('Fabricar o proteinado')).closest('details');
    expect(pergunta).not.toBeNull();
    if (pergunta === null) return;
    expect(within(pergunta).getByText('POP-32 · versão 4')).toBeTruthy();
    expect(within(pergunta).getByText('Pese o núcleo.')).toBeTruthy();
  });

  it('sem POP publicado, mostra o vazio com a orientação de contato', async () => {
    abrir(ajudaCom([]));
    expect(await screen.findByRole('heading', { level: 2, name: 'Ainda sem passo a passo publicado' })).toBeTruthy();
    expect(screen.getByText(/Use “Reportar problema”/)).toBeTruthy();
  });

  it('por padrão lê o POP vigente dos Padrões Máxima', async () => {
    abrir();
    expect(await screen.findByText('Fabricação de proteinado (batida)')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });
});
