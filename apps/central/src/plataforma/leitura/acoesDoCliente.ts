import { relogioDoAparelho } from '../relogio';
import { lerAmbienteDoBuild } from '../../app/ambiente';
import { clienteSupabaseCompartilhado } from '../supabase/clienteSupabase';
import { criarComandosDaAcao as criarComandosNoNucleo, type ComandosDaAcao } from '../supabase/nucleo/acoesDoCliente';

export type { ComandosDaAcao };

function clienteDaCentral() {
  return clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
}

export function criarComandosDaAcao(fazendaId: string, usuarioId: string): ComandosDaAcao {
  return criarComandosNoNucleo(clienteDaCentral(), fazendaId, usuarioId);
}

export function prazoDaAcao(dias: number): string {
  return new Intl.DateTimeFormat('en-CA').format(new Date(relogioDoAparelho.agora() + dias * 86_400_000));
}
