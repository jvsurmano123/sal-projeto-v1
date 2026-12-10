import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarConsultaDoSegundoFatorSupabase } from './adaptadores/consultaDoSegundoFatorSupabase.ts';
import { escreverLogNoConsole } from './adaptadores/escritorDeLogNoConsole.ts';
import { novoIdDeRequisicao } from './adaptadores/ids.ts';
import { criarLeitorDoPadraoDoPastoSupabase } from './adaptadores/leitorDoPadraoDoPastoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { criarLeitorDePastagemSupabase, criarLeitorDeRebanhoSupabase } from './adaptadores/leitoresDoNucleoSupabase.ts';
import {
  criarLeitorDaCorrecaoPelaChaveSupabase,
  criarRepositorioDeCadastroDoNucleoSupabase,
} from './adaptadores/repositorioDeCadastroDoNucleoSupabase.ts';
import { criarRepositorioDeAjustesDaFazendaSupabase } from './adaptadores/repositorioDeAjustesDaFazendaSupabase.ts';
import {
  criarRepositorioDoPadraoDeManejoSupabase,
  lerDocumentoDoPadraoDeManejo,
} from './adaptadores/repositorioDoPadraoDeManejoSupabase.ts';
import {
  criarLeitorDosRetirosSupabase,
  criarRepositorioDePastosSupabase,
} from './adaptadores/repositorioDePastosSupabase.ts';
import { criarRepositorioDasForrageirasSupabase } from './adaptadores/repositorioDasForrageirasSupabase.ts';
import { criarRepositorioDosPadroesDocumentaisSupabase } from './adaptadores/repositorioDosPadroesDocumentaisSupabase.ts';
import { criarRegistroDaConclusaoDaRevisaoSupabase } from './adaptadores/registroDaConclusaoDaRevisaoSupabase.ts';
import { criarRepositorioDaPastagemExtraSupabase } from './adaptadores/repositorioDaPastagemExtraSupabase.ts';
import { agoraEmMsDoServidor, relogioDoServidor } from './adaptadores/relogio.ts';
import { criarVerificadorDeSessaoSupabase } from './adaptadores/verificadorDeSessaoSupabase.ts';
import { ligarCadastroDosPastos, type ServidorDoCadastroDosPastos } from './cadastroDosPastos.ts';
import { ligarCasosDeUsoDoCadastroDoNucleo, type ServidorDoCadastroDoNucleo } from './cadastroDoNucleo.ts';
import type { DependenciasDaFuncao } from './manipulador.ts';
import { ligarCasosDeUsoDaPastagemExtra, type ServidorDaPastagemExtra } from './pastagemExtra.ts';
import { ligarCasosDeUsoDosPadroesMaxima, type ServidorDosPadroesMaxima } from './padroesMaxima.ts';
import { ligarCasosDeUsoDosPadroesDocumentais, type ServidorDosPadroesDocumentais } from './padroesDocumentais.ts';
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

export function comporPadroesDocumentais(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosPadroesDocumentais {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    casosDeUsoDoAutor: (autorId) =>
      ligarCasosDeUsoDosPadroesDocumentais(
        criarRepositorioDosPadroesDocumentaisSupabase(cliente, autorId),
        relogioDoServidor,
      ),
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

export function comporCadastroDosPastos(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoCadastroDosPastos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarCadastroDosPastos(criarLeitorDoUsuarioSupabase(cliente), {
    pastagem: criarLeitorDePastagemSupabase(cliente),
    cadastro: criarLeitorDosRetirosSupabase(cliente),
    rebanho: criarLeitorDeRebanhoSupabase(cliente),
    relogio: relogioDoServidor,
    pastosDoModo: (modo) => criarRepositorioDePastosSupabase(cliente, modo),
  });
}

export function comporPastagemExtra(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDaPastagemExtra {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    casosDeUsoDoComando: () =>
      ligarCasosDeUsoDaPastagemExtra({ gravacao: criarRepositorioDaPastagemExtraSupabase(cliente) }),
  };
}

export { comporGestao } from './adaptadores/gestaoDoServidor.ts';
export { comporConvites, comporServidorPublico } from './adaptadores/convitesDoServidor.ts';
export { comporConsultor } from './adaptadores/consultorDoServidor.ts';
export { comporConfiguracaoDaFazenda } from './adaptadores/configuracaoDaFazendaSupabase.ts';
export {
  comporDocumentoDoCliente,
  comporDocumentosDoCliente,
  comporDocumentosDoNucleo,
  comporEntregas,
  comporFichasDoCampo,
  comporFotosDoCampo,
  comporLancamentosDoCampo,
} from './composicaoDosDocumentos.ts';
