import type { DadosDosLotesDaTelaDeRebanho, Relogio } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { LoteDoRebanho, RebanhoDaFazenda } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { criarLeitoresDaPaginaDoRebanho } from '../cliente-rebanho/index.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';

export function rebanhoDaFazenda(lotesDaTela: DadosDosLotesDaTelaDeRebanho): RebanhoDaFazenda {
  const lotes: ReadonlyArray<LoteDoRebanho> = lotesDaTela.lotes.map((lote) => ({
    id: lote.id,
    nome: lote.nome,
    pasto: lote.pasto,
    categoria: lote.categoria,
    cabecas: lote.cabecas,
    pesoMedioKg: lote.pesoKg,
  }));
  return {
    unidadesAnimais: Math.round(lotesDaTela.lotes.reduce((soma, lote) => soma + lote.ua, 0)),
    lotes,
  };
}

export function criarLeitorDoRebanhoDaFazenda(cliente: ClienteSupabase, relogio: Relogio) {
  const lerLotes = criarLeitoresDaPaginaDoRebanho(cliente, relogio).lotes;
  return async (fazendaId: string): Promise<Resultado<RebanhoDaFazenda, ErroDeExemplo>> => {
    if (lerLotes === undefined) return { ok: false, erro: { codigo: 'falha_no_servidor' } };
    const lido = await lerLotes(fazendaId);
    return lido.ok ? { ok: true, valor: rebanhoDaFazenda(lido.valor.conteudo) } : lido;
  };
}
