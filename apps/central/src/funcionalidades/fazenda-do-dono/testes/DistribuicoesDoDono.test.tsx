import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { sucesso } from '@central/dominio';
import { configure, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import { DISTRIBUICOES } from '../../../plataforma/memoria/exemplos/fazendaDeAcompanhamento.ts';
import { TEXTO_DO_AVISO_DE_EXCLUSAO, TITULO_DO_AVISO_DE_EXCLUSAO } from '../telas/TelaDistribuicoes.tsx';

configure({ asyncUtilTimeout: 5_000 });

async function abrirComDistribuicoesDoBanco(papel: PapelDaPessoaNaFazenda) {
  abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: '/fazenda/f1/distribuicoes',
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel,
        permissoes: permissoesDaPessoaNaFazenda(papel),
      },
    ],
    fazendaDoDono: {
      lerDistribuicoes: () => Promise.resolve(sucesso({ origem: 'banco' as const, conteudo: DISTRIBUICOES })),
    },
  });
  await screen.findByRole('navigation', { name: 'Navegação principal' });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
}

describe('T-411 · excluir distribuição com dados do banco', () => {
  it('o dono vê o aviso honesto no lugar do botão que sumia, e nada é apagado pela tela', async () => {
    await abrirComDistribuicoesDoBanco('admin');
    expect(await screen.findByRole('table', { name: 'Distribuições lançadas' })).toBeTruthy();
    const aviso = screen.getByRole('note', { name: TITULO_DO_AVISO_DE_EXCLUSAO });
    expect(aviso.textContent).toContain(TEXTO_DO_AVISO_DE_EXCLUSAO);
    expect(screen.queryByRole('button', { name: 'Excluir selecionados' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Excluir/ })).toBeNull();
    expect(screen.getAllByText('Sede 5').length).toBeGreaterThan(0);
  });

  it('quem não é dono não recebe o aviso de exclusão', async () => {
    await abrirComDistribuicoesDoBanco('gerente');
    expect(await screen.findByRole('table', { name: 'Distribuições lançadas' })).toBeTruthy();
    expect(screen.queryByRole('note', { name: TITULO_DO_AVISO_DE_EXCLUSAO })).toBeNull();
  });
});
