import { describe, expect, it, vi } from 'vitest';
import { falha, sucesso } from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { criarSincronizarCampo } from './sincronizarCampo.ts';
import type { CofreDoCampo, ServidorDoCampo } from './portas.ts';

function montar(falharPacote: boolean) {
  const pacote = pacoteDoCampoDeTeste({ versoes: {} });
  const guardarPacote = vi.fn(async () => undefined);
  const cofre: CofreDoCampo = {
    lerPacote: async () => pacote,
    guardarPacote,
    lerFila: async () => [],
    enfileirar: async () => undefined,
    marcar: async () => undefined,
    descartar: async () => undefined,
    reabrir: async () => undefined,
    observar: () => () => undefined,
  };
  const servidor: ServidorDoCampo = {
    lerPacote: async () =>
      falharPacote ? falha({ codigo: 'falha_no_servidor' }) : sucesso({ ...pacote, geradoEm: '2026-12-10T10:00:00Z' }),
    registrar: async () => sucesso([]),
    decidir: async () => sucesso('aceito'),
    fichaDaBatida: async () => sucesso({ nome: 'ficha', pdfEmBase64: '' }),
  };
  return {
    sincronizar: criarSincronizarCampo({ cofre, servidor, relogio: { agora: () => Date.now() } }),
    guardarPacote,
  };
}

describe('E1.2 · falha do pacote do consultor', () => {
  it('mantém o último pacote no aparelho e devolve falha', async () => {
    const { sincronizar, guardarPacote } = montar(true);
    expect(await sincronizar({ fazendaId: 'fazenda' })).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
    expect(guardarPacote).not.toHaveBeenCalled();
  });
});
