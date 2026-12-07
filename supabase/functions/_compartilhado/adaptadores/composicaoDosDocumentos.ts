import { lerLotacao, lerPlanejamentoForrageiro } from '@central/aplicacao';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaVersaoVigenteSupabase } from './documentoDoNucleoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarServidorDoDocumentoDoCliente } from './documentoDoClienteSupabase.ts';
import {
  criarLeitorDeNutricaoSupabase,
  criarLeitorDePadroesVigentesSupabase,
  criarLeitorDoRebanhoAtualSupabase,
} from './leitoresDaNutricaoSupabase.ts';
import {
  criarLeitorDaFazendaSupabase,
  criarLeitorDePadroesSupabase,
  criarLeitorDePastagemSupabase,
  criarLeitorDeRebanhoSupabase,
  type LeitorDaFazenda,
} from './leitoresDoNucleoSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import { criarRepositorioDaLotacaoSupabase, type RecalcularLotacao } from './repositorioDaLotacaoSupabase.ts';
import { criarRepositorioDoPanSupabase } from './repositorioDoPanSupabase.ts';
import { criarRepositorioDoCalendarioSanitarioSupabase } from './repositorioDoCalendarioSanitarioSupabase.ts';
import { criarRepositorioDoPlanoDeTratosSupabase } from './repositorioDoPlanoDeTratosSupabase.ts';
import {
  criarLeitorDoCadastroDoCalendarioSupabase,
  criarLeitorDoCadastroDoPlanoDeTratosSupabase,
} from './leitoresDoCadastroDosPlanosSupabase.ts';
import {
  criarRepositorioDoPlanejamentoForrageiroSupabase,
  type RecalcularPlanejamentoForrageiro,
} from './repositorioDoPlanejamentoForrageiroSupabase.ts';
import { ligarCasosDeUsoDosDocumentosDoNucleo, type ServidorDosDocumentosDoNucleo } from '../documentosDoNucleo.ts';
import type { ServidorDoDocumentoDoCliente } from '../documentoDoCliente.ts';
import { RecalculoRecusado } from '../errosDaGravacao.ts';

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
