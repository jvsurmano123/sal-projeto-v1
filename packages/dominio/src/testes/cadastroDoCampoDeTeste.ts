import type { PacoteDoCampo } from '../campo/pacoteDoCampo.ts';
import { IDS_DO_CAMPO as I } from './idsDoCampoDeTeste.ts';

export const CADASTRO_DO_CAMPO_DE_TESTE = {
  retiros: [
    { id: I.retiroNorte, nome: 'Retiro Norte' },
    { id: I.retiroSul, nome: 'Retiro Sul' },
  ],
  pastos: [
    { id: I.pastoBuriti, nome: 'Buriti', retiroId: I.retiroNorte, areaHa: 40 },
    { id: I.pastoIpe, nome: 'Ipê', retiroId: I.retiroNorte, areaHa: 35 },
    { id: I.pastoSul, nome: 'Sul', retiroId: I.retiroSul, areaHa: 50 },
  ],
  vedacoes: [{ pastoId: I.pastoIpe, inicio: '2027-02-01', fim: '2027-06-30', motivo: 'vedacao' }],
  cochos: [{ id: I.cochoBuriti, nome: 'Cocho do Buriti', pastoId: I.pastoBuriti, principal: true }],
  cochosDosLotes: [
    { loteId: I.loteGarrotes, cochoId: I.cochoBuriti, suplementoId: I.mineral, categorias: [I.garrote] },
  ],
  categorias: [
    {
      id: I.bezerro,
      codigo: 'bezerro_mamando',
      nome: 'Bezerro mamando',
      sexo: 'macho',
      idadeMinima: 0,
      idadeMaxima: 8,
      ordem: 1,
    },
    {
      id: I.bezerra,
      codigo: 'bezerra_mamando',
      nome: 'Bezerra mamando',
      sexo: 'femea',
      idadeMinima: 0,
      idadeMaxima: 8,
      ordem: 2,
    },
    { id: I.garrote, codigo: 'garrote', nome: 'Garrote', sexo: 'macho', idadeMinima: 12, idadeMaxima: 24, ordem: 3 },
    {
      id: I.boiMagro,
      codigo: 'boi_magro',
      nome: 'Boi magro',
      sexo: 'macho',
      idadeMinima: 24,
      idadeMaxima: 36,
      ordem: 4,
    },
    {
      id: I.vaca,
      codigo: 'vaca_com_cria',
      nome: 'Vaca com cria',
      sexo: 'femea',
      idadeMinima: null,
      idadeMaxima: null,
      ordem: 5,
    },
  ],
  racas: [{ id: I.nelore, nome: 'Nelore', daFazenda: false }],
  causasDeMorte: [
    { id: I.raiva, nome: 'Raiva', grupo: 'doenca', exigeDescricao: false },
    { id: I.outraCausa, nome: 'Outra (descrever)', grupo: 'outros', exigeDescricao: true },
  ],
} satisfies Partial<PacoteDoCampo>;

export const ROTINA_DO_CAMPO_DE_TESTE = {
  suplementos: [
    { id: I.mineral, nome: 'Sal mineral 80', tipo: 'mineral', pesoDoSacoKg: 25, sacos: 12 },
    { id: I.semPeso, nome: 'Sem peso do saco', tipo: 'mineral', pesoDoSacoKg: null, sacos: null },
  ],
  formulas: [
    {
      id: I.formulaV1,
      suplementoId: I.mineral,
      numero: 1,
      vigenteDesde: '2026-01-01',
      motivo: 'inicial',
      ingredientes: [
        { insumoId: I.nucleo, inclusao: 0.5 },
        { insumoId: I.sal, inclusao: 0.5 },
      ],
    },
    {
      id: I.formulaV2,
      suplementoId: I.mineral,
      numero: 2,
      vigenteDesde: '2026-11-01',
      motivo: 'menos núcleo',
      ingredientes: [
        { insumoId: I.nucleo, inclusao: 0.4 },
        { insumoId: I.sal, inclusao: 0.6 },
      ],
    },
  ],
  pan: [{ categoriaId: I.garrote, mes: 12, suplementoId: I.mineral, semSuplementacao: false, gCabDia: 100 }],
  insumos: [
    { id: I.nucleo, nome: 'Núcleo', tipo: 'nucleo', quilos: 200 },
    { id: I.sal, nome: 'Sal comum', tipo: 'ingrediente', quilos: 300 },
    { id: I.vermifugo, nome: 'Vermífugo', tipo: 'sanidade', quilos: 2 },
  ],
  embalagens: [{ id: I.saco25, insumoId: I.nucleo, nome: 'Saco 25 kg', quilos: 25 }],
  camadas: [
    {
      id: '00000000-0000-4000-8020-000000000001',
      suplementoId: I.mineral,
      formulaVersaoId: I.formulaV1,
      batidaEventoId: '00000000-0000-4000-8021-000000000001',
      produzidaEm: '2026-10-01',
      sacosProduzidos: 40,
      sacosRestantes: 4,
    },
    {
      id: '00000000-0000-4000-8020-000000000002',
      suplementoId: I.mineral,
      formulaVersaoId: I.formulaV2,
      batidaEventoId: '00000000-0000-4000-8021-000000000002',
      produzidaEm: '2026-11-20',
      sacosProduzidos: 10,
      sacosRestantes: 8,
    },
  ],
  calendarioSanitario: [
    {
      id: I.itemVermifugo,
      ano: 2026,
      categoriaId: I.garrote,
      mes: 12,
      produtoId: I.vermifugo,
      dose: 10,
      unidade: 'g',
      obrigatorio: true,
    },
  ],
  tratos: [
    {
      operacaoId: I.operacao,
      ano: 2026,
      mes: 12,
      nome: 'Adubação',
      insumoId: I.sal,
      doseKgHa: 2,
      pastoId: I.pastoIpe,
      areaHa: 30,
    },
  ],
  pluviometros: [{ id: I.pluviometro, nome: 'Sede', retiroId: I.retiroNorte }],
  acoes: [
    {
      id: I.acao,
      titulo: 'Arrumar cerca',
      detalhe: null,
      area: 'pasto',
      prioridade: 'alta',
      prazo: '2026-12-01',
      responsavelId: I.usuario,
      origem: 'visita',
      situacao: 'aberta',
      feitaEm: null,
    },
  ],
} satisfies Partial<PacoteDoCampo>;
