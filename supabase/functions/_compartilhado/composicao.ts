import type { MedidorDeUso } from '@central/aplicacao';
import { criarArquivoDeEntregasSupabase } from './adaptadores/arquivoDeEntregasSupabase.ts';
import { criarArquivoDosRelatoriosSupabase } from './adaptadores/arquivoDosRelatoriosSupabase.ts';
import { lerAmbienteDoRastreio, lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
export { cofreDoLinkDaEntrega, comporAbrirEntrega } from './adaptadores/linksDaEntregaSupabase.ts';
import { criarConsultaDoSegundoFatorSupabase } from './adaptadores/consultaDoSegundoFatorSupabase.ts';
import { criarConsultaDaPessoaAtivaSupabase } from './adaptadores/consultaDaPessoaAtivaSupabase.ts';
import { criarLeitorDePedidoLgpd, criarPedidosLgpd } from './adaptadores/pedidosLgpdSupabase.ts';
import { ligarPedidosLgpd, type ServidorDosPedidosLgpd } from './pedidosLgpd.ts';
import { escreverLogNoConsole } from './adaptadores/escritorDeLogNoConsole.ts';
import { geradorDeIdDoServidor, novoIdDeRequisicao } from './adaptadores/ids.ts';
import { criarLeitorDoPadraoDoPastoSupabase } from './adaptadores/leitorDoPadraoDoPastoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { criarLeitorDaVersaoParaEntregaSupabase } from './adaptadores/leitorDaVersaoParaEntregaSupabase.ts';
import { criarLeitorDasFontesDoRelatorioSupabase } from './adaptadores/fontesDoRelatorioDaVisitaSupabase.ts';
import { criarFotosDoRelatorioSupabase } from './adaptadores/fotosDoRelatorioDaVisitaSupabase.ts';
import { criarRepositorioDoRelatorioDaVisitaSupabase } from './adaptadores/repositorioDoRelatorioDaVisitaSupabase.ts';
import { ligarFotosDoRelatorio, type ServidorDasFotosDoRelatorio } from './fotosDoRelatorio.ts';
import { geradorDoPdfDaEntrega } from './adaptadores/pdf-da-entrega/geradorDoPdfDaEntrega.ts';
import { geradorDoPdfDoRelatorioDaVisita } from './adaptadores/pdf-da-entrega/relatorioDaVisita.ts';
import { agoraEmMsDoServidor, relogioDoServidor } from './adaptadores/relogio.ts';
import { criarRegistroDaConclusaoDaRevisaoSupabase } from './adaptadores/registroDaConclusaoDaRevisaoSupabase.ts';
import { criarRepositorioDasForrageirasSupabase } from './adaptadores/repositorioDasForrageirasSupabase.ts';
import { criarRepositorioDosPadroesDocumentaisSupabase } from './adaptadores/repositorioDosPadroesDocumentaisSupabase.ts';
import { criarRepositorioDosPadroesDeTabelaSupabase } from './adaptadores/repositorioDosPadroesDeTabelaSupabase.ts';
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
import { criarRastreioDoSentry } from './adaptadores/rastreioDoSentry.ts';
import { ligarCasosDeUsoDoCadastroDoNucleo, type ServidorDoCadastroDoNucleo } from './cadastroDoNucleo.ts';
import { ligarEntregasDeDocumentos, type ServidorDasEntregas } from './entregasDeDocumentos.ts';
import { ligarLancamentosDoCampo, type ServidorDosLancamentos } from './lancamentosDoCampo.ts';
import { ligarFichasDoCampo, type ServidorDasFichas } from './fichasDoCampo.ts';
import { ligarAprovacaoDoDocumento, type ServidorDaAprovacao } from './aprovacaoDoDocumento.ts';
import { criarDependenciasDaAprovacao } from './adaptadores/aprovacaoDoDocumentoDoServidor.ts';
import { gerarPdfDaFichaDaBatida } from './adaptadores/pdf-da-entrega/fichaDaBatida.ts';
import { comporGeometriaDoPasto } from './adaptadores/geometriaDoPastoDoServidor.ts';
import { criarGeradorDoRelatorio } from './adaptadores/relatorioDoHistoricoSupabase.ts';
import { ligarRelatoriosDoHistorico, type ServidorDosRelatorios } from './relatoriosDoHistorico.ts';
import { comporRetiros } from './adaptadores/retirosDoServidor.ts';
import { comporSugestoes, criarRepositorioDasSugestoesSupabase } from './adaptadores/sugestoesDoServidor.ts';

import { ligarFotosDoCampo, type ServidorDasFotos } from './fotosDoCampo.ts';
import { criarFotosDoCampoSupabase } from './adaptadores/fotosDoCampoSupabase.ts';
import { criarRepositorioDosLancamentosSupabase } from './adaptadores/repositorioDosLancamentosSupabase.ts';
import { criarAutoresDoCampoSupabase } from './adaptadores/autoresDoCampoSupabase.ts';
import type { DependenciasDaFuncao } from './manipulador.ts';
import type { DependenciasDaFuncaoSemUsuario } from './manipuladorSemUsuario.ts';
import type { RastreadorDeErros } from '@central/aplicacao';
import { criarMedidorDeUsoSupabase } from './adaptadores/medidorDeUsoSupabase.ts';
import { ligarCasosDeUsoDosPadroesMaxima, type ServidorDosPadroesMaxima } from './padroesMaxima.ts';
import { ligarCasosDeUsoDosPadroesDocumentais, type ServidorDosPadroesDocumentais } from './padroesDocumentais.ts';
import type { ServidorDosPadroesDeTabela } from './padroesDeTabela.ts';
import { ligarRevisaoDaImportacao, type ServidorDaRevisaoDaImportacao } from './revisaoDaImportacao.ts';

export function comporServidor(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
  rastrearErro: RastreadorDeErros = criarRastreioDoSentry(lerAmbienteDoRastreio()),
): DependenciasDaFuncao {
  return {
    verificarSessao: criarVerificadorDeSessaoSupabase(ambiente),
    exigeSegundoFator: criarConsultaDoSegundoFatorSupabase(criarClienteDoServidor(ambiente)),
    pessoaAtiva: criarConsultaDaPessoaAtivaSupabase(criarClienteDoServidor(ambiente)),
    escreverLog: escreverLogNoConsole,
    rastrearErro,
    agoraEmMs: agoraEmMsDoServidor,
    novoIdDeRequisicao,
  };
}

export function comporDependenciasSemUsuario(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
  rastrearErro: RastreadorDeErros = criarRastreioDoSentry(lerAmbienteDoRastreio()),
): Omit<DependenciasDaFuncaoSemUsuario, 'chavesDeServico'> {
  const { escreverLog, agoraEmMs, novoIdDeRequisicao } = comporServidor(ambiente, rastrearErro);
  return { escreverLog, rastrearErro, agoraEmMs, novoIdDeRequisicao };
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

export function comporPadroesDeTabela(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosPadroesDeTabela {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    repositorio: criarRepositorioDosPadroesDeTabelaSupabase(cliente),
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

export function comporEntregas(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasEntregas {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarEntregasDeDocumentos(
    criarLeitorDoUsuarioSupabase(cliente),
    {
      versoes: criarLeitorDaVersaoParaEntregaSupabase(cliente),
      pdf: geradorDoPdfDaEntrega,
      arquivo: criarArquivoDeEntregasSupabase(cliente),
      relogio: relogioDoServidor,
    },
    {
      fontes: criarLeitorDasFontesDoRelatorioSupabase(cliente),
      fotos: criarFotosDoRelatorioSupabase(cliente),
      pdf: geradorDoPdfDoRelatorioDaVisita,
      relatorios: criarArquivoDosRelatoriosSupabase(cliente),
      ids: geradorDeIdDoServidor,
      relogio: relogioDoServidor,
    },
  );
}

export function comporLancamentosDoCampo(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosLancamentos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarLancamentosDoCampo(criarLeitorDoUsuarioSupabase(cliente), {
    lancamentos: criarRepositorioDosLancamentosSupabase(cliente),
    autores: criarAutoresDoCampoSupabase(cliente),
    suspeitas: criarRepositorioDasSugestoesSupabase(cliente),

    relogio: relogioDoServidor,
    ids: geradorDeIdDoServidor,
  });
}

export function comporFotosDoCampo(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasFotos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarFotosDoCampo(criarLeitorDoUsuarioSupabase(cliente), criarFotosDoCampoSupabase(cliente));
}

export function comporFotosDoRelatorio(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDasFotosDoRelatorio {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarFotosDoRelatorio(criarLeitorDoUsuarioSupabase(cliente), {
    relatorios: criarRepositorioDoRelatorioDaVisitaSupabase(cliente),
    cofre: criarFotosDoRelatorioSupabase(cliente),
  });
}

export function comporFichasDoCampo(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasFichas {
  return ligarFichasDoCampo(criarLeitorDoUsuarioSupabase(criarClienteDoServidor(ambiente)), gerarPdfDaFichaDaBatida);
}

export function comporRelatoriosDoHistorico(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDosRelatorios {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarRelatoriosDoHistorico(criarLeitorDoUsuarioSupabase(cliente), criarGeradorDoRelatorio(ambiente));
}

export function comporPedidosLgpd(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDosPedidosLgpd {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarPedidosLgpd(criarLeitorDoUsuarioSupabase(cliente), {
    ...criarPedidosLgpd(ambiente),
    lerPedido: criarLeitorDePedidoLgpd(ambiente),
  });
}

export function comporMedidorDeUso(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): MedidorDeUso {
  return criarMedidorDeUsoSupabase(criarClienteDoServidor(ambiente));
}

export { comporMotorDeDerivados } from './adaptadores/motorDeDerivadosDoServidor.ts';
export { comporFechamento, comporFormulas } from './adaptadores/composicaoDaNutricao.ts';
export { comporDistribuidor } from './adaptadores/distribuidorDeAvisosDoServidor.ts';

export function comporGerirRetiro(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()) {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    retiros: comporRetiros(ambiente),
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
  };
}

export function comporAprovacaoDoDocumento(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDaAprovacao {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarAprovacaoDoDocumento(criarLeitorDoUsuarioSupabase(cliente), {
    ...criarDependenciasDaAprovacao(cliente, geradorDeIdDoServidor),
    relogio: relogioDoServidor,
  });
}

export {
  comporDocumentoDoCliente,
  comporDocumentosDoCliente,
  comporDocumentosDoNucleo,
  comporPlanoTatico,
} from './adaptadores/composicaoDosDocumentos.ts';
export { comporGeometriaDoPasto, comporRetiros, comporSugestoes };
export { comporEstrutura } from './adaptadores/estruturaDaFazendaDoServidor.ts';
export { comporDietaPlanejada, comporGiroDeConfinamento } from './adaptadores/projecoesDoClienteSupabase.ts';
export { comporEstoqueDaFazenda } from './adaptadores/estoqueDaFazendaSupabase.ts';
export { comporGestao } from './adaptadores/gestaoDoServidor.ts';
export { comporCapacidadeECustoHora } from './adaptadores/capacidadeECustoHoraSupabase.ts';
export { comporPdfDosContratos } from './adaptadores/pdfDosContratosDoServidor.ts';
export { comporCadastroDosPastos, comporPastagemExtra } from './adaptadores/pastagemDoServidor.ts';
export { comporNotasDoPbc, comporPbcEmPdf } from './adaptadores/pbcDoServidor.ts';
export { comporConvites, comporServidorPublico } from './adaptadores/convitesDoServidor.ts';
export { comporEquipeMaxima } from './adaptadores/equipeMaximaDoServidor.ts';
export { comporRegioes } from './adaptadores/regioesDoServidor.ts';
export { comporConsultor } from './adaptadores/consultorDoServidor.ts';
export { comporDespesas } from './adaptadores/despesasDoServidor.ts';
export { comporChamados } from './adaptadores/chamadosDoServidor.ts';
export { comporConfiguracaoDaFazenda } from './adaptadores/configuracaoDaFazendaSupabase.ts';

export { comporPessoasSemEmail, type ServidorDePessoasSemEmail } from './adaptadores/pessoasSemEmailDoS.ts';
export { comporAgente, comporLeiturasDoAgente } from './adaptadores/agenteDoServidor.ts';
