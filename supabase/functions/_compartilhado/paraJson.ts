import type { Json } from '@central/contratos';

function objetoParaJson(valor: object): Json {
  const registro: Record<string, Json> = {};
  for (const [chave, item] of Object.entries(valor)) registro[chave] = paraJson(item);
  return registro;
}

export function paraJson(valor: unknown): Json {
  if (valor === null || typeof valor === 'string' || typeof valor === 'boolean') return valor;
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (Array.isArray(valor)) return valor.map(paraJson);
  if (typeof valor === 'object') return objetoParaJson(valor);
  return null;
}
