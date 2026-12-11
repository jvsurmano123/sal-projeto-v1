import { falha, sucesso } from '@central/dominio';
import type { ServidorDoFechamento } from '../fechamento.ts';
import { ligarCasosDeUsoDasFormulas, type ServidorDasFormulas } from '../formulas.ts';
import { falhaNaFuncao } from '../resposta.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaFazendaSupabase } from './leitoresDoNucleoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';
import { relogioDoServidor } from './relogio.ts';
import { criarRepositorioDasFormulasSupabase } from './repositorioDasFormulasSupabase.ts';
import { criarRepositorioDoFechamentoSupabase } from './repositorioDoFechamentoSupabase.ts';

export function comporFormulas(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasFormulas {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    lerFormulas: async (fazendaId) => {
      const lido = await criarRepositorioDasFormulasSupabase(cliente, '').ler(fazendaId);
      return lido.ok ? sucesso(lido.valor) : falha(falhaNaFuncao('defeito', { codigo: 'defeito_interno' }));
    },
    casosDeUsoDoAutor: (autorId) => ligarCasosDeUsoDasFormulas(criarRepositorioDasFormulasSupabase(cliente, autorId)),
  };
}

export function comporFechamento(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDoFechamento {
  const cliente = criarClienteDoServidor(ambiente);
  const motor = comporMotorDeDerivados(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    lerFazenda: criarLeitorDaFazendaSupabase(cliente),
    relogio: relogioDoServidor,
    fechamentos: criarRepositorioDoFechamentoSupabase(cliente),
    recalcularDerivados: (fazendaId) => motor.recalcularDerivados({ fazendaId }),
  };
}
