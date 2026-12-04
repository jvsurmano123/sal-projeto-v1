import { lerLotacao, lerPlanejamentoForrageiro } from '@central/aplicacao';
import { criarArquivoDeEntregasSupabase } from './adaptadores/arquivoDeEntregasSupabase.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarConsultaDoSegundoFatorSupabase } from './adaptadores/consultaDoSegundoFatorSupabase.ts';
import { criarLeitorDaVersaoVigenteSupabase } from './adaptadores/documentoDoNucleoSupabase.ts';
import { escreverLogNoConsole } from './adaptadores/escritorDeLogNoConsole.ts';
import { geradorDeIdDoServidor, novoIdDeRequisicao } from './adaptadores/ids.ts';
import { criarLeitorDoPadraoDoPastoSupabase } from './adaptadores/leitorDoPadraoDoPastoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { criarServidorDoDocumentoDoCliente } from './adaptadores/documentoDoClienteSupabase.ts';
import { criarLeitorDaVersaoParaEntregaSupabase } from './adaptadores/leitorDaVersaoParaEntregaSupabase.ts';
import {
  criarLeitorDeNutricaoSupabase,
  criarLeitorDePadroesVigentesSupabase,
  criarLeitorDoRebanhoAtualSupabase,
} from './adaptadores/leitoresDaNutricaoSupabase.ts';
import {
  criarLeitorDaFazendaSupabase,
  criarLeitorDePadroesSupabase,
  criarLeitorDePastagemSupabase,
  criarLeitorDeRebanhoSupabase,
  type LeitorDaFazenda,
} from './adaptadores/leitoresDoNucleoSupabase.ts';
import { geradorDoPdfDaEntrega } from './adaptadores/pdf-da-entrega/geradorDoPdfDaEntrega.ts';
import { agoraEmMsDoServidor, relogioDoServidor } from './adaptadores/relogio.ts';
import { criarRegistroDaConclusaoDaRevisaoSupabase } from './adaptadores/registroDaConclusaoDaRevisaoSupabase.ts';
import { criarRepositorioDasForrageirasSupabase } from './adaptadores/repositorioDasForrageirasSupabase.ts';
import { criarRepositorioDosPadroesDocumentaisSupabase } from './adaptadores/repositorioDosPadroesDocumentaisSupabase.ts';
import {
  criarRepositorioDaLotacaoSupabase,
  type RecalcularLotacao,
} from './adaptadores/repositorioDaLotacaoSupabase.ts';
import {
  criarLeitorDaCorrecaoPelaChaveSupabase,
  criarRepositorioDeCadastroDoNucleoSupabase,
} from './adaptadores/repositorioDeCadastroDoNucleoSupabase.ts';
import { criarRepositorioDeAjustesDaFazendaSupabase } from './adaptadores/repositorioDeAjustesDaFazendaSupabase.ts';
import {
  criarRepositorioDoPadraoDeManejoSupabase,
  lerDocumentoDoPadraoDeManejo,
} from './adaptadores/repositorioDoPadraoDeManejoSupabase.ts';
import { criarRepositorioDoPanSupabase } from './adaptadores/repositorioDoPanSupabase.ts';
import { criarRepositorioDoCalendarioSanitarioSupabase } from './adaptadores/repositorioDoCalendarioSanitarioSupabase.ts';
import { criarRepositorioDoPlanoDeTratosSupabase } from './adaptadores/repositorioDoPlanoDeTratosSupabase.ts';
import {
  criarLeitorDoCadastroDoCalendarioSupabase,
  criarLeitorDoCadastroDoPlanoDeTratosSupabase,
} from './adaptadores/leitoresDoCadastroDosPlanosSupabase.ts';
import {
  criarRepositorioDoPlanejamentoForrageiroSupabase,
  type RecalcularPlanejamentoForrageiro,
} from './adaptadores/repositorioDoPlanejamentoForrageiroSupabase.ts';
import { criarVerificadorDeSessaoSupabase } from './adaptadores/verificadorDeSessaoSupabase.ts';
import {
  criarLeitorDosRetirosSupabase,
  criarRepositorioDePastosSupabase,
} from './adaptadores/repositorioDePastosSupabase.ts';
import { ligarCadastroDosPastos, type ServidorDoCadastroDosPastos } from './cadastroDosPastos.ts';
import { ligarCasosDeUsoDoCadastroDoNucleo, type ServidorDoCadastroDoNucleo } from './cadastroDoNucleo.ts';
import { ligarEntregasDeDocumentos, type ServidorDasEntregas } from './entregasDeDocumentos.ts';
import { ligarCasosDeUsoDosDocumentosDoNucleo, type ServidorDosDocumentosDoNucleo } from './documentosDoNucleo.ts';
import type { ServidorDoDocumentoDoCliente } from './documentoDoCliente.ts';
import { RecalculoRecusado } from './errosDaGravacao.ts';
import { ligarLancamentosDoCampo, type ServidorDosLancamentos } from './lancamentosDoCampo.ts';
import { ligarFichasDoCampo, type ServidorDasFichas } from './fichasDoCampo.ts';
import { ligarFotosDoCampo, type ServidorDasFotos } from './fotosDoCampo.ts';
import { criarFotosDoCampoSupabase } from './adaptadores/fotosDoCampoSupabase.ts';
import { criarRepositorioDosLancamentosSupabase } from './adaptadores/repositorioDosLancamentosSupabase.ts';
import type { DependenciasDaFuncao } from './manipulador.ts';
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

function lerOCalculoDoNucleo(cliente: ClienteDoServidor) {
  return {
    pastagem: criarLeitorDePastagemSupabase(cliente),
    padroes: criarLeitorDePadroesSupabase(cliente),
    rebanho: criarLeitorDeRebanhoSupabase(cliente),
    relogio: relogioDoServidor,
  };
}

type CalculoDoNucleo = ReturnType<typeof lerOCalculoDoNucleo>;

function recalcularLotacao(calculo: CalculoDoNucleo): RecalcularLotacao {
  return async (fazenda, entrada) => {
    const lotacao = await lerLotacao(calculo, { fazenda, epoca: entrada.epoca });
    if (!lotacao.ok) throw new RecalculoRecusado(lotacao.erro);
    return { lotacao: lotacao.valor, recomendacao: entrada.recomendacao };
  };
}

function recalcularPlanejamento(calculo: CalculoDoNucleo): RecalcularPlanejamentoForrageiro {
  return async (fazenda, ano, entrada) => {
    const planejamento = await lerPlanejamentoForrageiro(calculo, {
      fazenda,
      ano,
      premissasInformadas: entrada.premissas,
    });
    if (!planejamento.ok) throw new RecalculoRecusado(planejamento.erro);
    return { planejamento: planejamento.valor, recomendacao: entrada.recomendacao };
  };
}

type BaseDosDocumentos = {
  readonly cliente: ClienteDoServidor;
  readonly calculo: CalculoDoNucleo;
  readonly lerFazenda: LeitorDaFazenda;
};

function repositoriosDoAutor({ cliente, calculo, lerFazenda }: BaseDosDocumentos, autorId: string) {
  return {
    lotacoes: criarRepositorioDaLotacaoSupabase(cliente, autorId, {
      lerFazenda,
      recalcular: recalcularLotacao(calculo),
    }),
    planejamentos: criarRepositorioDoPlanejamentoForrageiroSupabase(cliente, autorId, {
      lerFazenda,
      recalcular: recalcularPlanejamento(calculo),
    }),
    pans: criarRepositorioDoPanSupabase(cliente, autorId),
    calendarios: criarRepositorioDoCalendarioSanitarioSupabase(cliente, autorId),
    planosDeTratos: criarRepositorioDoPlanoDeTratosSupabase(cliente, autorId),
  };
}

export function comporDocumentosDoCliente(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()) {
  return {
    cliente: criarClienteDoServidor(ambiente),
    servidor: comporDocumentosDoNucleo(ambiente),
    relogio: relogioDoServidor,
  };
}

export function comporDocumentoDoCliente(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoDocumentoDoCliente {
  return criarServidorDoDocumentoDoCliente(criarClienteDoServidor(ambiente));
}

export function comporDocumentosDoNucleo(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosDocumentosDoNucleo {
  const cliente = criarClienteDoServidor(ambiente);
  const calculo = lerOCalculoDoNucleo(cliente);
  const lerFazenda = criarLeitorDaFazendaSupabase(cliente);
  const nutricao = {
    nutricao: criarLeitorDeNutricaoSupabase(cliente),
    rebanhoAtual: criarLeitorDoRebanhoAtualSupabase(cliente),
    padroesVigentes: criarLeitorDePadroesVigentesSupabase(cliente),
    cadastroDoCalendario: criarLeitorDoCadastroDoCalendarioSupabase(cliente),
    cadastroDosTratos: criarLeitorDoCadastroDoPlanoDeTratosSupabase(cliente),
  };
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    lerFazenda,
    lerVersaoVigente: criarLeitorDaVersaoVigenteSupabase(cliente),
    casosDeUsoDoAutor: (autorId) =>
      ligarCasosDeUsoDosDocumentosDoNucleo({
        ...calculo,
        ...nutricao,
        ...repositoriosDoAutor({ cliente, calculo, lerFazenda }, autorId),
      }),
  };
}

export function comporEntregas(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasEntregas {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarEntregasDeDocumentos(criarLeitorDoUsuarioSupabase(cliente), {
    versoes: criarLeitorDaVersaoParaEntregaSupabase(cliente),
    pdf: geradorDoPdfDaEntrega,
    arquivo: criarArquivoDeEntregasSupabase(cliente),
    relogio: relogioDoServidor,
  });
}

export function comporLancamentosDoCampo(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosLancamentos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarLancamentosDoCampo(criarLeitorDoUsuarioSupabase(cliente), {
    lancamentos: criarRepositorioDosLancamentosSupabase(cliente),
    relogio: relogioDoServidor,
    ids: geradorDeIdDoServidor,
  });
}

export function comporFotosDoCampo(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasFotos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarFotosDoCampo(criarLeitorDoUsuarioSupabase(cliente), criarFotosDoCampoSupabase(cliente));
}

export function comporFichasDoCampo(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasFichas {
  return ligarFichasDoCampo(criarLeitorDoUsuarioSupabase(criarClienteDoServidor(ambiente)));
}
export { comporGestao } from './adaptadores/gestaoDoServidor.ts';
export { comporConvites, comporServidorPublico } from './adaptadores/convitesDoServidor.ts';
export { comporConsultor } from './adaptadores/consultorDoServidor.ts';
export { comporConfiguracaoDaFazenda } from './adaptadores/configuracaoDaFazendaSupabase.ts';
