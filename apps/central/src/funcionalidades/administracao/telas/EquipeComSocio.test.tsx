import type { PessoaDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;
const FAZENDA = 'f1';
const NOTA = 'Sócio do cliente: desligar ver valores, ver PBC ou aprovar não vale para esta pessoa (D-1042).';

const GERENTE_SOCIO: PessoaDaFazenda = {
  id: 'vinculo-socio',
  fazendaId: FAZENDA,
  usuarioId: 'socio',
  versao: 1,
  perfil: 'gerente',
  retiros: [],
  excecoes: [{ permissao: 'ver_valores', estado: 'desliga' }],
  ativo: true,
};

const CAPATAZ: PessoaDaFazenda = { ...GERENTE_SOCIO, id: 'vinculo-capataz', usuarioId: 'capataz', perfil: 'capataz' };

function abrirEquipe() {
  const autor: UsuarioParaAutorizar = {
    id: EU,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  };
  abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: '/fazenda/f1/equipe',
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: EU } },
    fazendasDaPessoa: [
      {
        fazendaId: FAZENDA,
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel: 'admin',
        permissoes: permissoesDaPessoaNaFazenda('admin'),
      },
    ],
    gestao: {
      autor,
      equipe: [GERENTE_SOCIO, CAPATAZ],
      socios: ['socio'],
      nomes: [
        { usuarioId: 'socio', nome: 'Carlos Mendes', papel: 'gerente' },
        { usuarioId: 'capataz', nome: 'Zé Carlos', papel: 'capataz' },
      ],
      retiros: [{ id: 'r1', nome: 'Barreiro' }],
    },
  });
}

function linhaDe(nome: string) {
  const linha = screen.getByRole('button', { name: `Editar ${nome}` }).closest('li');
  if (linha === null) throw new Error(`sem a linha de ${nome}`);
  return linha;
}

describe('B4.2 · T-406 · D-1042 · a exceção não vale para o sócio do cliente', () => {
  it('a pessoa sócia mostra o selo e a exceção marcada como sem efeito; a outra não', async () => {
    abrirEquipe();
    await screen.findByRole('button', { name: 'Editar Carlos Mendes' });
    expect(within(linhaDe('Carlos Mendes')).getByText('Sócio')).toBeTruthy();
    expect(within(linhaDe('Carlos Mendes')).getByText('− Ver valores em R$ (não vale: sócio)')).toBeTruthy();
    expect(within(linhaDe('Zé Carlos')).queryByText('Sócio')).toBeNull();
    expect(within(linhaDe('Zé Carlos')).getByText('− Ver valores em R$')).toBeTruthy();
  });

  it('a gaveta da pessoa sócia traz a nota e marca a permissão desligada que não vale para ela', async () => {
    abrirEquipe();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Carlos Mendes' }));
    const gaveta = screen.getByRole('dialog');
    expect(within(gaveta).getByText(NOTA)).toBeTruthy();
    expect(within(gaveta).getAllByLabelText(/não vale para sócio$/)).toHaveLength(1);
    expect(within(gaveta).getByLabelText(/^Ver valores em R\$.*não vale para sócio$/)).toBeTruthy();
  });

  it('a gaveta de quem não é sócio não traz a nota', async () => {
    abrirEquipe();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Zé Carlos' }));
    const gaveta = screen.getByRole('dialog');
    expect(within(gaveta).queryByText(NOTA)).toBeNull();
    expect(within(gaveta).queryAllByLabelText(/não vale para sócio$/)).toHaveLength(0);
  });
});
