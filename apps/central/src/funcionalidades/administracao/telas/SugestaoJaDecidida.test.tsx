import type { CanalDaGestao, SugestaoParaAFazenda } from '@central/aplicacao';
import { falha, type UsuarioParaAutorizar } from '@central/dominio';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;
const FAZENDA = 'f1';

const SUGERIDA: SugestaoParaAFazenda = {
  id: 'sugestao-1',
  titulo: 'Fora da faixa · Cocho do Buriti · 03/12',
  descricao: '7 sacos para uma instrução de 2 sacos (o limite é 6).',
  sugestao: 'Corrigir para 4 sacos',
  situacao: 'sugerida',
  sugeridoPor: 'consultora',
  decididoPor: null,
  decididoEm: null,
  motivo: null,
};

function abrirComReenvio(decidirSugestao: NonNullable<CanalDaGestao['decidirSugestao']>) {
  const autor: UsuarioParaAutorizar = {
    id: EU,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  };
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: '/fazenda/f1/aprovacoes',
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
    gestao: { autor, sugestoes: [SUGERIDA], nomes: [{ usuarioId: EU, nome: 'João Ferraz', papel: 'admin' }] },
    canalDaGestao: { decidirSugestao },
  });
}

describe('D-951 · reenvio da decisão da sugestão pela fazenda', () => {
  it('sugestao_ja_decidida vira "já decidida": sem mensagem de erro e com a lista recarregada', async () => {
    const decidir = vi.fn<NonNullable<CanalDaGestao['decidirSugestao']>>(() =>
      Promise.resolve(falha({ codigo: 'recusado', motivo: 'sugestao_ja_decidida' })),
    );
    const { casosDeUso } = abrirComReenvio(decidir);
    const ler = vi.spyOn(casosDeUso.gestao, 'lerSugestoesDaFazenda');
    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar e corrigir' }));
    expect(await screen.findByText(/já tinha sido decidida/)).toBeTruthy();
    expect(screen.queryByText(/O servidor recusou/)).toBeNull();
    expect(decidir).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(ler).toHaveBeenCalled();
    });
  });

  it('outra recusa do servidor continua aparecendo como erro', async () => {
    abrirComReenvio(() => Promise.resolve(falha({ codigo: 'recusado', motivo: 'outra_coisa' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar e corrigir' }));
    expect(await screen.findByText('O servidor recusou: confira os campos.')).toBeTruthy();
    expect(screen.queryByText(/já tinha sido decidida/)).toBeNull();
  });
});
