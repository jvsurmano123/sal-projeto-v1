import { sucesso, type ProcedimentoOperacional } from '@central/dominio';
import { configure, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import type { LeitorDaAjuda } from '../../ajuda-da-tela';

configure({ asyncUtilTimeout: 5_000 });

function pop(codigo: string, titulo: string, [moduloDoCampo, ...quemVe]: ReadonlyArray<string>) {
  const procedimento: ProcedimentoOperacional = {
    codigo,
    titulo,
    blocos: [{ tipo: 'texto', texto: `Como fazer: ${titulo}.` }],
    moduloDoCampo: moduloDoCampo ?? '',
    quemVe,
    midia: '',
    vinculo: '',
  };
  return procedimento;
}

const POPS = [
  pop('POP-41', 'Fazer a batida do proteinado', ['Batida', 'Suplementador', 'Capataz']),
  pop('POP-42', 'Conferir o estoque', ['Estoque', 'Gerente']),
  pop('POP-43', 'Fechar o repasse', ['Estoque', 'Consultor', 'Gestor']),
];

function abrir(pops: ReadonlyArray<ProcedimentoOperacional>) {
  const ajuda: LeitorDaAjuda = { lerPopsPublicados: () => Promise.resolve(sucesso({ versao: 2, pops })) };
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: '/fazenda/f1/ajuda',
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel: 'admin',
        permissoes: permissoesDaPessoaNaFazenda('admin'),
      },
    ],
    ajuda,
  });
}

describe('T-410 · E15 · D-961 · D-962 · a ajuda da fazenda lê os POPs publicados para a fazenda', () => {
  it('mostra os POPs da fazenda por categoria, sem o POP só da equipe Máxima e sem selo de exemplo', async () => {
    abrir(POPS);
    expect(await screen.findByRole('heading', { level: 1, name: 'Como podemos ajudar?' })).toBeTruthy();
    expect(await screen.findByText('Fazer a batida do proteinado')).toBeTruthy();
    expect(screen.getByText('Conferir o estoque')).toBeTruthy();
    expect(screen.queryByText('Fechar o repasse')).toBeNull();
    expect(screen.getByRole('button', { name: /Batida/, pressed: false })).toBeTruthy();
    expect(screen.getByText(/Fale primeiro com o seu consultor/)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.queryByText(/ainda não foram escritos/)).toBeNull();
  });

  it('a categoria e a busca filtram os passo a passo', async () => {
    abrir(POPS);
    fireEvent.click(await screen.findByRole('button', { name: /Estoque/, pressed: false }));
    expect(screen.queryByText('Fazer a batida do proteinado')).toBeNull();
    expect(screen.getByText('Conferir o estoque')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Estoque/, pressed: true }));
    fireEvent.change(screen.getByLabelText('Buscar na ajuda'), { target: { value: 'proteinado' } });
    expect(screen.getByText('Fazer a batida do proteinado')).toBeTruthy();
    expect(screen.queryByText('Conferir o estoque')).toBeNull();
  });

  it('sem POP publicado para a fazenda, orienta falar com o consultor', async () => {
    abrir([POPS[2]].filter((item) => item !== undefined));
    expect(await screen.findByRole('heading', { level: 2, name: 'Ainda sem passo a passo publicado' })).toBeTruthy();
    expect(screen.getByText(/Se for um problema no app, use “Reportar problema”/)).toBeTruthy();
  });
});
