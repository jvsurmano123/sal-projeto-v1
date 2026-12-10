import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { relogioDoServidor } from './relogio.ts';
import { ligarDespesasDoServidor, type DespesasDoServidor } from '../despesasDoServidor.ts';

export function comporDespesas(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): DespesasDoServidor {
  return ligarDespesasDoServidor({
    cliente: criarClienteDoServidor(ambiente),
    relogio: relogioDoServidor,
    ids: geradorDeIdDoServidor,
  });
}
