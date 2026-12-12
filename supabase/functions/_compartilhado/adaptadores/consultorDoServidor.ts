import { criarRepositorioDaAberturaDaFazendaSupabase } from './aberturaDaFazendaSupabase.ts';
import { criarRepositorioDoSaldoInicialSupabase } from './saldoInicialSupabase.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import {
  criarRepositorioDaImplantacaoSupabase,
  criarRepositorioDasDespesasSupabase,
  criarRepositorioDosClientesNovosSupabase,
} from './repositoriosDoConsultorSupabase.ts';
import { ligarConsultor, type ServidorDoConsultor } from '../consultor.ts';

export function comporConsultor(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDoConsultor {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarConsultor({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    relogio: relogioDoServidor,
    despesas: criarRepositorioDasDespesasSupabase(cliente),
    clientes: criarRepositorioDosClientesNovosSupabase(cliente),
    implantacao: criarRepositorioDaImplantacaoSupabase(cliente),
    aberturas: criarRepositorioDaAberturaDaFazendaSupabase(cliente),
    saldosIniciais: criarRepositorioDoSaldoInicialSupabase(cliente),
  });
}
