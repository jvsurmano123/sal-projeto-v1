import type { RastreadorDeErros } from '@central/aplicacao';
import { criarRastreadorSentry, type ModuloDoSentry } from './rastreadorSentry.ts';
import { rastreadorNulo } from './rastreadorNulo.ts';

export type OpcoesDoRastreio = {
  readonly dsn?: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
  readonly lerUsuarioId?: () => string | undefined;
  readonly carregarSdk?: () => Promise<ModuloDoSentry>;
};

export function criarRastreio(opcoes: OpcoesDoRastreio): RastreadorDeErros {
  if (opcoes.dsn === undefined) return rastreadorNulo;
  return criarRastreadorSentry({
    dsn: opcoes.dsn,
    ambiente: opcoes.ambiente,
    versao: opcoes.versao,
    carregarSdk: opcoes.carregarSdk ?? carregarSdkDoSentry,
    ...(opcoes.lerUsuarioId === undefined ? {} : { lerUsuarioId: opcoes.lerUsuarioId }),
  });
}

const carregarSdkDoSentry: () => Promise<ModuloDoSentry> = () => import('@sentry/react');
