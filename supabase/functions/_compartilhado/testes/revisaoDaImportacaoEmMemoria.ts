import { criarAjustarParametrosDoPasto, criarCorrigirCategoriaDoLote, type Relogio } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  criarRevisaoDaImportacaoEmMemoria,
  type RevisaoDaImportacaoEmMemoria,
} from '@central/aplicacao/testes/revisaoDaImportacaoEmMemoria.ts';
import { dadosDaImportacaoDeExemplo } from '@central/aplicacao/testes/importacaoDaFazendaExemplo.ts';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarRevisaoDaImportacao } from '../revisaoDaImportacao.ts';
import { USUARIO_DE_TESTE } from './dependenciasEmMemoria.ts';
import { AGORA, FAZENDA_DA_CARTEIRA, type PerfilDeTeste } from './padroesEmMemoria.ts';

const LOTES_A_REVISAR = [
  ['lote-7', 'novilha'],
  ['lote-recria-barreiro', 'garrote'],
  ['lote-vacas-do-acude', 'vaca_com_cria'],
] as const;

const PASTOS_A_REVISAR = ['pasto-grota-funda', 'pasto-cabeceira', 'pasto-capim-branco'] as const;

async function revisarTudo(memoria: RevisaoDaImportacaoEmMemoria, relogio: Relogio, usuario: UsuarioParaAutorizar) {
  const corrigir = criarCorrigirCategoriaDoLote({ cadastro: memoria.cadastro, relogio });
  const ajustar = criarAjustarParametrosDoPasto({ cadastro: memoria.cadastro, padroes: memoria.padroes, relogio });
  for (const [loteId, categoria] of LOTES_A_REVISAR) {
    await corrigir({ usuario, fazendaId: FAZENDA_DA_CARTEIRA, loteId, categoria });
  }
  for (const pastoId of PASTOS_A_REVISAR) {
    await ajustar({
      usuario,
      fazendaId: FAZENDA_DA_CARTEIRA,
      pastoId,
      forrageiraId: 'marandu',
      fracaoDaAreaEfetiva: 0.85,
      justificativa: 'Forrageira escolhida na revisão da importação (D-830)',
      valores: {},
    });
  }
}

export function montarServidorDaRevisaoEmMemoria(perfil: PerfilDeTeste) {
  const memoria = criarRevisaoDaImportacaoEmMemoria({
    ...dadosDaImportacaoDeExemplo(FAZENDA_DA_CARTEIRA),
    nomesDosUsuarios: { [USUARIO_DE_TESTE.id]: 'Renata' },
  });
  const relogio = criarRelogioEmMemoria(instanteDeTeste(AGORA));
  const usuario = { id: USUARIO_DE_TESTE.id, ...perfil };
  const servidor = ligarRevisaoDaImportacao({
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ ...usuario, id: usuarioId }),
    conclusao: memoria.conclusao,
    relogio,
  });
  return { memoria, servidor, revisarTudo: () => revisarTudo(memoria, relogio, usuario) };
}
