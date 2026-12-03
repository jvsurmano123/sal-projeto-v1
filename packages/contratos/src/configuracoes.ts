import {
  CANAIS_DO_AVISO,
  CAPACIDADE_MAXIMA_DO_VEICULO_KG,
  PESO_MAXIMO_DO_SACO_KG,
  TEMAS_DA_PESSOA,
  TIPOS_DE_AVISO,
} from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';

const pesoDoSaco = decimal(2, PESO_MAXIMO_DO_SACO_KG + 1)
  .refine((valor) => valor > 0 && valor <= PESO_MAXIMO_DO_SACO_KG)
  .nullable();
const capacidadeDoVeiculo = decimal(1, CAPACIDADE_MAXIMA_DO_VEICULO_KG + 1)
  .refine((valor) => valor > 0 && valor <= CAPACIDADE_MAXIMA_DO_VEICULO_KG)
  .nullable();

export const esquemaDoPedidoDaConfiguracaoDaFazenda = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  comando: z.strictObject({
    tipo: z.literal('salvar'),
    configuracao: z.strictObject({
      fazendaId: z.uuid(),
      pesoDoSacoKg: pesoDoSaco,
      capacidadeDoVeiculoKg: capacidadeDoVeiculo,
    }),
  }),
});

export const esquemaDaLinhaDaConfiguracaoDaFazenda = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    versao: z.number().int().min(1),
    peso_do_saco_kg: z.number().nullable(),
    capacidade_do_veiculo_kg: z.number().nullable(),
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    pesoDoSacoKg: linha.peso_do_saco_kg,
    capacidadeDoVeiculoKg: linha.capacidade_do_veiculo_kg,
  }));

export const esquemaDosCanaisDeAviso = z.partialRecord(z.enum(TIPOS_DE_AVISO), z.array(z.enum(CANAIS_DO_AVISO)));

export const esquemaDaLinhaDaPreferencia = z
  .object({
    versao: z.number().int().min(1),
    tema: z.enum(TEMAS_DA_PESSOA),
    fotos_so_no_wifi: z.boolean(),
    canais: esquemaDosCanaisDeAviso,
  })
  .transform((linha) => ({
    versao: linha.versao,
    tema: linha.tema,
    fotosSoNoWifi: linha.fotos_so_no_wifi,
    canais: linha.canais,
  }));
