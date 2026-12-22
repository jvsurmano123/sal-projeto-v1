import { describe, expect, it, vi } from 'vitest';
import { falha, paraInstante, sucesso } from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { criarSincronizarCampo } from './sincronizarCampo.ts';
import type { CofreDoCampo, ServidorDoCampo } from './portas.ts';

function montar(falharPacote: 'falha' | 'sucesso') {
  const pacote = pacoteDoCampoDeTeste({ versoes: {} });
  const guardarPacote = vi.fn(() => Promise.resolve(undefined));
  const cofre: CofreDoCampo = {
    lerPacote: () => Promise.resolve(pacote),
    guardarPacote,
    lerFila: () => Promise.resolve([]),
    enfileirar: () => Promise.resolve(),
    marcar: () => Promise.resolve(),
    marcarEnviados: () => Promise.resolve(),
    descartar: () => Promise.resolve(),
    reabrir: () => Promise.resolve(),
    substituir: () => Promise.resolve(true),
    observar: () => () => undefined,
  };
  const servidor: ServidorDoCampo = {
    lerPacote: () =>
      Promise.resolve(
        falharPacote === 'falha'
          ? falha({ codigo: 'falha_no_servidor' })
          : sucesso({ ...pacote, geradoEm: '2026-12-10T10:00:00Z' }),
      ),
    registrar: () => Promise.resolve(sucesso([])),
    decidir: () => Promise.resolve(sucesso('aceito')),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    fichaDaBatida: () => Promise.resolve(sucesso({ nome: 'ficha', pdfEmBase64: '' })),
  };
  return {
    sincronizar: criarSincronizarCampo({
      cofre,
      servidor,
      relogio: { agora: () => paraInstante(Date.parse('2026-12-10T10:00:00Z')) },
    }),
    guardarPacote,
  };
}

describe('E1.2 · falha do pacote do consultor', () => {
  it('mantém o último pacote no aparelho e devolve falha', async () => {
    const { sincronizar, guardarPacote } = montar('falha');
    expect(await sincronizar({ fazendaId: 'fazenda' })).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
    expect(guardarPacote).not.toHaveBeenCalled();
  });
});
