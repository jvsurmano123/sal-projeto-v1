import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarConsultaDoSegundoFatorSupabase } from './adaptadores/consultaDoSegundoFatorSupabase.ts';
import { escreverLogNoConsole } from './adaptadores/escritorDeLogNoConsole.ts';
import { novoIdDeRequisicao } from './adaptadores/ids.ts';
import { agoraEmMsDoServidor } from './adaptadores/relogio.ts';
import { criarVerificadorDeSessaoSupabase } from './adaptadores/verificadorDeSessaoSupabase.ts';
import type { DependenciasDaFuncao } from './manipulador.ts';

export function comporServidor(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): DependenciasDaFuncao {
  return {
    verificarSessao: criarVerificadorDeSessaoSupabase(ambiente),
    exigeSegundoFator: criarConsultaDoSegundoFatorSupabase(criarClienteDoServidor(ambiente)),
    escreverLog: escreverLogNoConsole,
    agoraEmMs: agoraEmMsDoServidor,
    novoIdDeRequisicao,
  };
}
