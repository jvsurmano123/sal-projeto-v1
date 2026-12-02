import { hectaresDeTeste, vedacaoDeTeste } from '@central/dominio/testes';
import type { PastoDaFazenda } from '../pastagem/portas.ts';
import type { LoteAtivo } from '../rebanho/portas.ts';
import {
  BRAQUIARAO,
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  RETIRO_DA_SEDE,
  RETIRO_DO_CORREGO,
  idDoPasto,
  loteNoPasto,
} from './fazendaExemplo.ts';
import { criarLeitorDoPadraoDoPastoEmMemoria } from './cadastroDoNucleoEmMemoria.ts';
import { criarGeradorDeIdEmMemoria } from './emMemoria.ts';
import { criarLeitorDePadroesEmMemoria, criarLeitorDeRebanhoEmMemoria } from './lotacaoEmMemoria.ts';
import { criarLeitorDoCadastroDaPastagemEmMemoria, criarPastagemEditavelEmMemoria } from './pastagemEmMemoria.ts';

export const PASTO_A_REVISAR = 37;
export const PASTO_DESCONHECIDO = 40;
export const PASTO_VEDADO = 20;
const AREA_DO_PASTO_A_REVISAR = 12;

const NOMES_DOS_LOTES: Readonly<Record<string, string>> = {
  'lote-garrotes-a': 'G-01',
  'lote-garrotes-b': 'G-02',
  'lote-bezerros': 'B-01',
  'lote-bezerras': 'B-02',
  'lote-novilhas': 'N-01',
  'lote-garrotes-c': 'G-03',
  'lote-bois': 'E-01',
  'lote-vacas-sem-pasto': 'V-01',
};

const PASTO_SEM_PARAMETROS: PastoDaFazenda = {
  pastoId: idDoPasto(PASTO_A_REVISAR),
  nome: `Pasto ${String(PASTO_A_REVISAR)}`,
  retiroId: RETIRO_DO_CORREGO,
  areaFormada: hectaresDeTeste(AREA_DO_PASTO_A_REVISAR),
};

const LOTES: ReadonlyArray<LoteAtivo> = [
  ...LOTES_DA_FAZENDA_EXEMPLO,
  loteNoPasto({
    loteId: 'lote-vacas-sem-pasto',
    pasto: PASTO_DESCONHECIDO,
    categoria: 'vaca_solteira',
    cabecas: 40,
    quilos: 420,
  }),
].map((lote) => ({ ...lote, nome: NOMES_DOS_LOTES[lote.loteId] ?? lote.nome }));

const COCHOS_POR_PASTO = 3;

export const CADASTRO_DA_FAZENDA_EXEMPLO = {
  fazenda: FAZENDA_EXEMPLO,
  cochos: PASTAGEM_DA_FAZENDA_EXEMPLO.pastos.map(({ pastoId }, indice) => ({
    pastoId,
    cochos: (indice % COCHOS_POR_PASTO) + 1,
  })),
  retiros: [
    { id: RETIRO_DA_SEDE, nome: 'Sede' },
    { id: RETIRO_DO_CORREGO, nome: 'Córrego' },
  ],
  forrageiras: [{ id: BRAQUIARAO, nome: 'Braquiarão' }],
};

export function criarPastosDaFazendaExemploEmMemoria() {
  return {
    pastagem: criarPastagemEditavelEmMemoria(FAZENDA_EXEMPLO.id, {
      pastos: [...PASTAGEM_DA_FAZENDA_EXEMPLO.pastos, PASTO_SEM_PARAMETROS],
      parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros,
      vedacoes: [{ pastoId: idDoPasto(PASTO_VEDADO), vedacao: vedacaoDeTeste('2026-11-15', '2027-02-28') }],
    }),
    padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
    rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES }),
    cadastroDaPastagem: criarLeitorDoCadastroDaPastagemEmMemoria(CADASTRO_DA_FAZENDA_EXEMPLO),
    padraoDoPasto: criarLeitorDoPadraoDoPastoEmMemoria({
      fazendaId: FAZENDA_EXEMPLO.id,
      manejoDaFazenda: PADROES_VIGENTES.parametrosDeManejo.manejo,
      forrageiras: Object.fromEntries(PADROES_VIGENTES.forrageiras.parametros),
    }),
    ids: criarGeradorDeIdEmMemoria('pasto-novo'),
  };
}

export type PastosDaFazendaExemploEmMemoria = ReturnType<typeof criarPastosDaFazendaExemploEmMemoria>;
