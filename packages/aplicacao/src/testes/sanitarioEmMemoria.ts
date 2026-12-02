import type { AplicacaoSanitaria, ItemDoCalendarioSanitario } from '@central/dominio';
import type { LeitorDoSanitario, LoteDoSanitario } from '../sanitario/portas.ts';

export type SanitarioEmMemoria = {
  readonly lotes: ReadonlyArray<LoteDoSanitario>;
  readonly itens: ReadonlyArray<ItemDoCalendarioSanitario>;
  readonly aplicacoes: ReadonlyArray<AplicacaoSanitaria>;
  readonly semConexao?: true;
};

const SEM_CONEXAO = { ok: false, erro: { codigo: 'sem_conexao' } } as const;

export function criarLeitorDoSanitarioEmMemoria(estado: SanitarioEmMemoria): LeitorDoSanitario {
  return {
    lerLoteDoSanitario: (_fazendaId, loteId) =>
      Promise.resolve(
        estado.semConexao
          ? SEM_CONEXAO
          : { ok: true, valor: estado.lotes.find((lote) => lote.loteId === loteId) ?? null },
      ),
    lerItemVigente: (_fazendaId, itemId) =>
      Promise.resolve({ ok: true, valor: estado.itens.find((item) => item.id === itemId) ?? null }),
    lerAplicacoes: (_fazendaId, loteId, itemId) =>
      Promise.resolve({
        ok: true,
        valor: estado.aplicacoes.filter((aplicacao) => aplicacao.loteId === loteId && aplicacao.itemId === itemId),
      }),
  };
}
