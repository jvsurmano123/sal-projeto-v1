type Then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) => Promise<unknown>;

function cortar(resposta: unknown, intervalo: [number, number] | null): unknown {
  if (intervalo === null || resposta === null || typeof resposta !== 'object') return resposta;
  const data = (resposta as { data?: unknown }).data;
  if (!Array.isArray(data)) return resposta;
  return { ...resposta, data: data.slice(intervalo[0], intervalo[1] + 1) };
}

export function respeitarRange<B extends Record<string, unknown>>(builder: B): B {
  let intervalo: [number, number] | null = null;
  const builderComRange = builder as Record<string, unknown>;
  builderComRange.range = (de: number, ate: number) => {
    intervalo = [de, ate];
    return builder;
  };
  const thenOriginal = builderComRange.then as Then;
  builderComRange.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
    thenOriginal((r) => ok(cortar(r, intervalo)), falha);
  return builder;
}
