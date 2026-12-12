import type { LinhaDaAvaliacaoDePasto } from './pastosDoPbc.ts';

export type LinhaDoEventoDeAvaliacao = { readonly dia_fato: string; readonly payload: unknown };

function campoDoPayload(payload: unknown, chave: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(chave in payload)) return null;
  const valor: unknown = Reflect.get(payload, chave);
  return valor;
}

function textoDoPayloadDaAvaliacao(payload: unknown, chave: string): string | undefined {
  const valor = campoDoPayload(payload, chave);
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function numeroDoPayloadDaAvaliacao(payload: unknown, chave: string): number | undefined {
  const valor = campoDoPayload(payload, chave);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

export function avaliacaoDoPastoDoEvento(linha: LinhaDoEventoDeAvaliacao): LinhaDaAvaliacaoDePasto | undefined {
  const pastoId = textoDoPayloadDaAvaliacao(linha.payload, 'pastoId');
  if (pastoId === undefined) return undefined;
  return {
    pastoId,
    dia_fato: linha.dia_fato,
    condicao: textoDoPayloadDaAvaliacao(linha.payload, 'condicao'),
    infestacao: numeroDoPayloadDaAvaliacao(linha.payload, 'infestacao'),
    perfilDeInvasoras: textoDoPayloadDaAvaliacao(linha.payload, 'perfilInvasoras'),
    aguada: textoDoPayloadDaAvaliacao(linha.payload, 'aguada'),
    cerca: textoDoPayloadDaAvaliacao(linha.payload, 'cerca'),
  };
}
