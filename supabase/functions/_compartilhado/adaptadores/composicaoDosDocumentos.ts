import type { Relogio } from '@central/aplicacao';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaVersaoVigenteSupabase } from './documentoDoNucleoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { criarServidorDoDocumentoDoCliente } from './documentoDoClienteSupabase.ts';
import { criarServidorDoPlanoTatico } from './planoTaticoSupabase.ts';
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
import { criarLeitorDasAreasDoBalancoSupabase } from './areasDoBalancoSupabase.ts';
import { criarLeitorDoPlanoTaticoDoBalancoSupabase } from './planoTaticoDoBalancoSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import { criarRepositorioDaLotacaoSupabase } from './repositorioDaLotacaoSupabase.ts';
import { criarRepositorioDoPanSupabase } from './repositorioDoPanSupabase.ts';
import { criarRepositorioDoCalendarioSanitarioSupabase } from './repositorioDoCalendarioSanitarioSupabase.ts';
import { criarRepositorioDoPlanoDeTratosSupabase } from './repositorioDoPlanoDeTratosSupabase.ts';
import {
  criarLeitorDoCadastroDoCalendarioSupabase,
  criarLeitorDoCadastroDoPlanoDeTratosSupabase,
} from './leitoresDoCadastroDosPlanosSupabase.ts';
import { criarRepositorioDoPlanejamentoForrageiroSupabase } from './repositorioDoPlanejamentoForrageiroSupabase.ts';
import { ligarCasosDeUsoDosDocumentosDoNucleo, type ServidorDosDocumentosDoNucleo } from '../documentosDoNucleo.ts';
import type { ServidorDoDocumentoDoCliente } from '../documentoDoCliente.ts';
import type { ServidorDoPlanoTatico } from '../planoTatico.ts';
import { recalcularLotacao, recalcularPlanejamento } from '../recalculoDosDocumentos.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';

function lerOCalculoDoNucleo(cliente: ClienteDoServidor, relogio: Relogio) {
  return {
    pastagem: criarLeitorDePastagemSupabase(cliente),
    padroes: criarLeitorDePadroesSupabase(cliente),
    rebanho: criarLeitorDeRebanhoSupabase(cliente),
    relogio,
  };
}

type CalculoDoNucleo = ReturnType<typeof lerOCalculoDoNucleo>;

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

export function comporDocumentosDoCliente(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
  relogio: Relogio = relogioDoServidor,
) {
  return {
    cliente: criarClienteDoServidor(ambiente),
    servidor: comporDocumentosDoNucleo(ambiente, relogio),
    relogio,
  };
}

export function comporDocumentoDoCliente(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoDocumentoDoCliente {
  return criarServidorDoDocumentoDoCliente(criarClienteDoServidor(ambiente));
}

export function comporPlanoTatico(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDoPlanoTatico {
  return criarServidorDoPlanoTatico(criarClienteDoServidor(ambiente));
}

export function comporDocumentosDoNucleo(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
  relogio: Relogio = relogioDoServidor,
): ServidorDosDocumentosDoNucleo {
  const cliente = criarClienteDoServidor(ambiente);
  const motor = comporMotorDeDerivados(ambiente, relogio);
  const calculo = lerOCalculoDoNucleo(cliente, relogio);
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
    recalcularDerivados: (fazendaId) => motor.recalcularDerivados({ fazendaId }),
    casosDeUsoDoAutor: (autorId) =>
      ligarCasosDeUsoDosDocumentosDoNucleo({
        ...calculo,
        ...nutricao,
        areasIntegradas: criarLeitorDasAreasDoBalancoSupabase(cliente),
        planoTatico: criarLeitorDoPlanoTaticoDoBalancoSupabase(cliente),
        ...repositoriosDoAutor({ cliente, calculo, lerFazenda }, autorId),
      }),
  };
}
