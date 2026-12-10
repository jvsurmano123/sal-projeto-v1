import type { Relogio } from '@central/aplicacao';
import { criarDias, criarFuso, criarMesDoAno, ErroInterno } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { criarLeitoresDoNucleoSupabase } from '../leitoresDoNucleoSupabase.ts';
import { geradorDeIdDoAparelho } from '../../ids.ts';
import {
  criarCadastroSomenteLeitura,
  criarLeitorDoCadastroDaPastagemSupabase,
  criarLeitorDoFuso,
} from './cadastroDaPastagem.ts';
import { criarLeitorDasAreasDoBalanco } from './areasDoBalanco.ts';
import { criarLeitorDoPlanoTaticoDoBalanco } from './planoTaticoDoBalanco.ts';
import { criarDocumentosDaLotacao, criarDocumentosDoPlanejamento } from './documentosDaPastagem.ts';
import { criarLeitorDaRevisaoDaImportacaoSupabase } from './leitorDaRevisaoDaImportacao.ts';
import { criarLeitorDoPadraoDoPastoSupabase } from './leitorDoPadraoDoPasto.ts';
import { criarLeitorDePadroesVigentesSupabase, criarLeitorDoRebanhoAtualSupabase } from './leitorDoRebanhoAtual.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuario.ts';
import { recusarEscrita } from './recusarEscrita.ts';
import { criarRepositorioDasForrageirasSupabase } from './repositorioDasForrageiras.ts';
import { criarRepositorioDeAjustesDaFazendaSupabase } from './repositorioDeAjustesDaFazenda.ts';
import { criarRepositorioDoPadraoDeManejoSupabase } from './repositorioDoPadraoDeManejo.ts';
import { criarRepositorioDoPanSupabase } from './repositorioDoPan.ts';

const FUSO_DA_MAXIMA = 'America/Cuiaba';
const NOVEMBRO = 11;
const DIAS_DE_SAFRA = 150;

function inicioDasEpocasDaMetodologia() {
  const mesDeInicioDasAguas = criarMesDoAno(NOVEMBRO);
  const diasDeSafra = criarDias(DIAS_DE_SAFRA);
  if (!mesDeInicioDasAguas.ok || !diasDeSafra.ok) throw new ErroInterno('calendário das épocas fora da faixa');
  return { mesDeInicioDasAguas: mesDeInicioDasAguas.valor, diasDeSafra: diasDeSafra.valor };
}

function fusoDaMaxima() {
  const fuso = criarFuso(FUSO_DA_MAXIMA);
  if (!fuso.ok) throw new ErroInterno('fuso da Máxima inválido');
  return fuso.valor;
}

export function criarAdaptadoresDoNucleo(cliente: ClienteSupabase, relogio: Relogio) {
  const { pastagem, padroes, rebanho, nutricao } = criarLeitoresDoNucleoSupabase(cliente);
  const lerFuso = criarLeitorDoFuso(cliente);
  const documentos = { cliente, calculo: { pastagem, padroes, rebanho, relogio }, lerFuso };
  const usuarios = criarLeitorDoUsuarioSupabase(cliente);
  const padraoDeManejo = criarRepositorioDoPadraoDeManejoSupabase(cliente);
  const ajustes = criarRepositorioDeAjustesDaFazendaSupabase(cliente);
  const padraoDoPasto = criarLeitorDoPadraoDoPastoSupabase(cliente, { padroes: padraoDeManejo, ajustes });
  const cadastroDaPastagem = criarLeitorDoCadastroDaPastagemSupabase(cliente);
  const cadastro = criarCadastroSomenteLeitura(cliente);
  const doCalculo = { fuso: fusoDaMaxima(), lerFuso, pastagem, padroes, rebanho };
  return {
    vinculos: usuarios,
    usuarios,
    padroes: padraoDeManejo,
    ajustes,
    forrageiras: criarRepositorioDasForrageirasSupabase(cliente),
    lotacao: { ...doCalculo, documentos: criarDocumentosDaLotacao(documentos), cadastro: cadastroDaPastagem },
    planejamento: {
      ...doCalculo,
      areasIntegradas: criarLeitorDasAreasDoBalanco(cliente),
      planoTatico: criarLeitorDoPlanoTaticoDoBalanco(cliente),
      planejamentos: criarDocumentosDoPlanejamento(documentos),
      padraoDeManejo,
      ajustes,
    },
    pastagem: {
      pastagem: { ...pastagem, ...cadastro },
      padroes,
      rebanho,
      cadastroDaPastagem,
      padraoDoPasto,
      ids: geradorDeIdDoAparelho,
    },
    pan: {
      fuso: fusoDaMaxima(),
      inicioDasEpocas: inicioDasEpocasDaMetodologia(),
      pans: criarRepositorioDoPanSupabase(cliente),
      nutricao,
      rebanho: criarLeitorDoRebanhoAtualSupabase(cliente),
      padroes: criarLeitorDePadroesVigentesSupabase(cliente),
    },
    importacao: {
      revisao: criarLeitorDaRevisaoDaImportacaoSupabase(cliente),
      conclusao: { concluirRevisao: recusarEscrita },
      cadastro,
      padroes: padraoDoPasto,
    },
  };
}
