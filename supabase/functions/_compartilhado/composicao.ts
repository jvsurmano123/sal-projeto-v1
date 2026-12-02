import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarConsultaDoSegundoFatorSupabase } from './adaptadores/consultaDoSegundoFatorSupabase.ts';
import { escreverLogNoConsole } from './adaptadores/escritorDeLogNoConsole.ts';
import { novoIdDeRequisicao } from './adaptadores/ids.ts';
import { criarLeitorDoPadraoDoPastoSupabase } from './adaptadores/leitorDoPadraoDoPastoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { agoraEmMsDoServidor, relogioDoServidor } from './adaptadores/relogio.ts';
import {
  criarLeitorDaCorrecaoPelaChaveSupabase,
  criarRepositorioDeCadastroDoNucleoSupabase,
} from './adaptadores/repositorioDeCadastroDoNucleoSupabase.ts';
import { criarRepositorioDeAjustesDaFazendaSupabase } from './adaptadores/repositorioDeAjustesDaFazendaSupabase.ts';
import {
  criarRepositorioDoPadraoDeManejoSupabase,
  lerDocumentoDoPadraoDeManejo,
} from './adaptadores/repositorioDoPadraoDeManejoSupabase.ts';
import { criarVerificadorDeSessaoSupabase } from './adaptadores/verificadorDeSessaoSupabase.ts';
import { ligarCasosDeUsoDoCadastroDoNucleo, type ServidorDoCadastroDoNucleo } from './cadastroDoNucleo.ts';
import type { DependenciasDaFuncao } from './manipulador.ts';
import { ligarCasosDeUsoDosPadroesMaxima, type ServidorDosPadroesMaxima } from './padroesMaxima.ts';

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
        relogio: relogioDoServidor,
      }),
  };
}

export function comporCadastroDoNucleo(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoCadastroDoNucleo {
  const cliente = criarClienteDoServidor(ambiente);
  const padroes = criarLeitorDoPadraoDoPastoSupabase(cliente, {
    padroes: { ler: () => lerDocumentoDoPadraoDeManejo(cliente) },
    ajustes: criarRepositorioDeAjustesDaFazendaSupabase(cliente),
  });
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    casosDeUsoDoComando: (chave) =>
      ligarCasosDeUsoDoCadastroDoNucleo({
        cadastro: criarRepositorioDeCadastroDoNucleoSupabase(cliente, { chave }),
        padroes,
        relogio: relogioDoServidor,
      }),
    lerCorrecaoPelaChave: criarLeitorDaCorrecaoPelaChaveSupabase(cliente),
  };
}
