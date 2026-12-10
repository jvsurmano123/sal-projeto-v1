import { lerLotacao, lerPlanejamentoForrageiro } from '@central/aplicacao';
import { criarArquivoDeEntregasSupabase } from './adaptadores/arquivoDeEntregasSupabase.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarServidorDoDocumentoDoCliente } from './adaptadores/documentoDoClienteSupabase.ts';
import { geradorDeIdDoServidor } from './adaptadores/ids.ts';
import { criarLeitorDaVersaoVigenteSupabase } from './adaptadores/documentoDoNucleoSupabase.ts';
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
import {
  criarLeitorDoCadastroDoCalendarioSupabase,
  criarLeitorDoCadastroDoPlanoDeTratosSupabase,
} from './adaptadores/leitoresDoCadastroDosPlanosSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { geradorDoPdfDaEntrega } from './adaptadores/pdf-da-entrega/geradorDoPdfDaEntrega.ts';
import { relogioDoServidor } from './adaptadores/relogio.ts';
import {
  criarRepositorioDaLotacaoSupabase,
  type RecalcularLotacao,
} from './adaptadores/repositorioDaLotacaoSupabase.ts';
import { criarRepositorioDoCalendarioSanitarioSupabase } from './adaptadores/repositorioDoCalendarioSanitarioSupabase.ts';
import { criarRepositorioDoPlanoDeTratosSupabase } from './adaptadores/repositorioDoPlanoDeTratosSupabase.ts';
import {
  criarRepositorioDoPlanejamentoForrageiroSupabase,
  type RecalcularPlanejamentoForrageiro,
} from './adaptadores/repositorioDoPlanejamentoForrageiroSupabase.ts';
import { criarRepositorioDoPanSupabase } from './adaptadores/repositorioDoPanSupabase.ts';
import { criarRepositorioDosLancamentosSupabase } from './adaptadores/repositorioDosLancamentosSupabase.ts';
import { criarFotosDoCampoSupabase } from './adaptadores/fotosDoCampoSupabase.ts';
import { ligarEntregasDeDocumentos, type ServidorDasEntregas } from './entregasDeDocumentos.ts';
import { ligarCasosDeUsoDosDocumentosDoNucleo, type ServidorDosDocumentosDoNucleo } from './documentosDoNucleo.ts';
import type { ServidorDoDocumentoDoCliente } from './documentoDoCliente.ts';
import { RecalculoRecusado } from './errosDaGravacao.ts';
import { ligarLancamentosDoCampo, type ServidorDosLancamentos } from './lancamentosDoCampo.ts';
import { ligarFichasDoCampo, type ServidorDasFichas } from './fichasDoCampo.ts';
import { ligarFotosDoCampo, type ServidorDasFotos } from './fotosDoCampo.ts';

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
