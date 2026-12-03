import { describe, expect, it } from 'vitest';
import type { ItemDaFila } from './portas.ts';
import { criarCofreDoCampoEmMemoria } from '../../testes/index.ts';
import { criarDescartarDoCampo } from './descartarDoCampo.ts';

function item(id: string, situacao: ItemDaFila['situacao'], autorId = 'eu') {
  return {
    fazendaId: 'f',
    autorId,
    hoje: '2026-12-03',
    decisao: 'pode' as const,
    situacao,
    erro: null,
    enviadoEm: null,
    lancamento: {
      id,
      fazendaId: 'f',
      diaFato: '2026-12-03',
      registradoEm: '2026-12-03T10:00:00.000Z',
      payloadVersao: 3 as const,
      regraVersao: '1',
      versoesConhecidas: {},
      tipo: 'acao_comentada' as const,
      payload: { acaoId: 'a', texto: 't' },
    },
  };
}

describe('T-592 · descartar pendência', () => {
  it('descarta só o que o servidor recusou, e só de quem lançou', async () => {
    const cofre = criarCofreDoCampoEmMemoria();
    await cofre.enfileirar(item('recusado', 'recusado'));
    await cofre.enfileirar(item('pendente', 'aguardando_envio'));
    await cofre.enfileirar(item('alheio', 'recusado', 'outro'));
    const descartar = criarDescartarDoCampo({ cofre });
    expect(await descartar({ fazendaId: 'f', id: 'pendente', autorId: 'eu' })).toEqual({
      ok: false,
      erro: { codigo: 'so_o_que_foi_recusado' },
    });
    expect(await descartar({ fazendaId: 'f', id: 'alheio', autorId: 'eu' })).toEqual({
      ok: false,
      erro: { codigo: 'de_outra_pessoa' },
    });
    expect((await descartar({ fazendaId: 'f', id: 'recusado', autorId: 'eu' })).ok).toBe(true);
    expect((await cofre.lerFila('f')).map(({ lancamento }) => lancamento.id)).toEqual(['pendente', 'alheio']);
  });
});
