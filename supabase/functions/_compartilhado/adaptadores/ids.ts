import type { GeradorDeId } from '@central/aplicacao';

export const novoIdDeRequisicao = (): string => crypto.randomUUID();

export const geradorDeIdDoServidor = { gerar: (): string => crypto.randomUUID() } satisfies GeradorDeId;
