import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarConsultaDoSegundoFatorSupabase } from './adaptadores/consultaDoSegundoFatorSupabase.ts';
import { escreverLogNoConsole } from './adaptadores/escritorDeLogNoConsole.ts';
import { novoIdDeRequisicao } from './adaptadores/ids.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { agoraEmMsDoServidor, relogioDoServidor } from './adaptadores/relogio.ts';
import { criarRegistroDaConclusaoDaRevisaoSupabase } from './adaptadores/registroDaConclusaoDaRevisaoSupabase.ts';
import { criarRepositorioDasForrageirasSupabase } from './adaptadores/repositorioDasForrageirasSupabase.ts';
import { criarRepositorioDeAjustesDaFazendaSupabase } from './adaptadores/repositorioDeAjustesDaFazendaSupabase.ts';
import { criarRepositorioDoPadraoDeManejoSupabase } from './adaptadores/repositorioDoPadraoDeManejoSupabase.ts';
import { criarVerificadorDeSessaoSupabase } from './adaptadores/verificadorDeSessaoSupabase.ts';
import type { DependenciasDaFuncao } from './manipulador.ts';
import { ligarCasosDeUsoDosPadroesMaxima, type ServidorDosPadroesMaxima } from './padroesMaxima.ts';
import { ligarRevisaoDaImportacao, type ServidorDaRevisaoDaImportacao } from './revisaoDaImportacao.ts';

export function comporServidor(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): DependenciasDaFuncao {
  return {
    verificarSessao: criarVerificadorDeSessaoSupabase(ambiente),
    exigeSegundoFator: criarConsultaDoSegundoFatorSupabase(criarClienteDoServidor(ambiente)),
    escreverLog: escreverLogNoConsole,
    agoraEmMs: agoraEmMsDoServidor,
    novoIdDeRequisicao,
  };
}

export function comporPadroesMaxima(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDosPadroesMaxima {
  const cliente = criarClienteDoServidor(ambiente);
  const ajustes = criarRepositorioDeAjustesDaFazendaSupabase(cliente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    casosDeUsoDoAutor: (autorId) =>
      ligarCasosDeUsoDosPadroesMaxima({
        padroes: criarRepositorioDoPadraoDeManejoSupabase(cliente, autorId),
        ajustes,
        forrageiras: criarRepositorioDasForrageirasSupabase(cliente, autorId),
        relogio: relogioDoServidor,
      }),
  };
}

export function comporRevisaoDaImportacao(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDaRevisaoDaImportacao {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarRevisaoDaImportacao({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    conclusao: criarRegistroDaConclusaoDaRevisaoSupabase(cliente),
    relogio: relogioDoServidor,
  });
}
