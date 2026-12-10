import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { relogioDoServidor } from './relogio.ts';
import type { DespesasDoServidor } from '../despesasDoServidor.ts';
import { ligarDespesasDoServidor } from './servidorDasDespesas.ts';

export function comporDespesas(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): DespesasDoServidor {
  return ligarDespesasDoServidor({
    cliente: criarClienteDoServidor(ambiente),
    relogio: relogioDoServidor,
    ids: geradorDeIdDoServidor,
  });
}
