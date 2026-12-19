import type { DependenciasDoAgente, LeiturasDoAgente } from '../agente.ts';
import {
  criarDiarioDoAgenteSupabase,
  criarLeiturasDoAgenteSupabase,
  criarVinculoDaSessaoDoAgenteSupabase,
} from './agenteSupabase.ts';
import { lerAmbienteDoRastreio, lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarConsultaDaPessoaAtivaSupabase } from './consultaDaPessoaAtivaSupabase.ts';
import { criarConsultaDoSegundoFatorSupabase } from './consultaDoSegundoFatorSupabase.ts';
import { escreverLogNoConsole } from './escritorDeLogNoConsole.ts';
import { geradorDeIdDoServidor, novoIdDeRequisicao } from './ids.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarRastreioDoSentry } from './rastreioDoSentry.ts';
import { agoraEmMsDoServidor } from './relogio.ts';
import { criarVerificadorDeSessaoSupabase } from './verificadorDeSessaoSupabase.ts';

export function comporAgente(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): DependenciasDoAgente {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    urlDoSupabase: ambiente.urlDoSupabase,
    verificarSessao: criarVerificadorDeSessaoSupabase(ambiente),
    pessoaAtiva: criarConsultaDaPessoaAtivaSupabase(cliente),
    exigeSegundoFator: criarConsultaDoSegundoFatorSupabase(cliente),
    vincularSessao: criarVinculoDaSessaoDoAgenteSupabase(ambiente),
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    registrarChamada: criarDiarioDoAgenteSupabase(cliente),
    escreverLog: escreverLogNoConsole,
    rastrearErro: criarRastreioDoSentry(lerAmbienteDoRastreio()),
    agoraEmMs: agoraEmMsDoServidor,
    novoIdDeRequisicao,
    gerarId: () => geradorDeIdDoServidor.gerar(),
  };
}

export function comporLeiturasDoAgente(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): LeiturasDoAgente {
  return criarLeiturasDoAgenteSupabase(ambiente);
}
