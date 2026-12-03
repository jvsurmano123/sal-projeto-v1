import { describe, expect, it } from 'vitest';
import { criarCofreDoCampoEmMemoria } from '../../testes/index.ts';
import type { ItemDaFila } from './portas.ts';
import { criarTentarDeNovoNoCampo } from './tentarDeNovoNoCampo.ts';

function item(id: string, situacao: ItemDaFila['situacao'], autorId = 'eu') {
  return {
    fazendaId: 'f',
    autorId,
    hoje: '2026-12-03',
    decisao: 'pode' as const,
    situacao,
    erro: situacao === 'recusado' ? { codigo: 'saldo_insuficiente', campo: null } : null,
    enviadoEm: situacao === 'recusado' ? '2026-12-03T11:00:00.000Z' : null,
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

describe('T-592 · tentar de novo o que o servidor recusou', () => {
  it('o servidor não grava o recusado, então o mesmo lançamento volta para a fila sem o erro e na mesma ordem', async () => {
    const cofre = criarCofreDoCampoEmMemoria();
    await cofre.enfileirar(item('recusado', 'recusado'));
    await cofre.enfileirar(item('pendente', 'aguardando_envio'));
    const tentar = criarTentarDeNovoNoCampo({ cofre });
    expect((await tentar({ fazendaId: 'f', id: 'recusado', autorId: 'eu' })).ok).toBe(true);
    const fila = await cofre.lerFila('f');
    expect(fila.map(({ lancamento, situacao, erro, enviadoEm }) => [lancamento.id, situacao, erro, enviadoEm])).toEqual(
      [
        ['recusado', 'aguardando_envio', null, null],
        ['pendente', 'aguardando_envio', null, null],
      ],
    );
  });

  it('não reabre o que está em revisão, o que é de outra pessoa nem o que não existe', async () => {
    const cofre = criarCofreDoCampoEmMemoria();
    await cofre.enfileirar(item('revisao', 'em_revisao'));
    await cofre.enfileirar(item('alheio', 'recusado', 'outro'));
    const tentar = criarTentarDeNovoNoCampo({ cofre });
    expect(await tentar({ fazendaId: 'f', id: 'revisao', autorId: 'eu' })).toEqual({
      ok: false,
      erro: { codigo: 'so_o_que_foi_recusado' },
    });
    expect(await tentar({ fazendaId: 'f', id: 'alheio', autorId: 'eu' })).toEqual({
      ok: false,
      erro: { codigo: 'de_outra_pessoa' },
    });
    expect(await tentar({ fazendaId: 'f', id: 'nenhum', autorId: 'eu' })).toEqual({
      ok: false,
      erro: { codigo: 'nao_encontrado' },
    });
  });
});
