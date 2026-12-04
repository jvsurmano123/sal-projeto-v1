export type RegistroDoPayload = Readonly<Record<string, unknown>>;

export function ehRegistro(valor: unknown): valor is RegistroDoPayload {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function lerRegistro(valor: unknown): RegistroDoPayload | undefined {
  return ehRegistro(valor) ? valor : undefined;
}

export function lerLista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

export function lerTexto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : undefined;
}

export function lerNumero(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

export function lerBooleano(valor: unknown): boolean | undefined {
  return typeof valor === 'boolean' ? valor : undefined;
}

export function somarCampoDasLinhas(valor: unknown, campo: string): number {
  return lerLista(valor).reduce<number>((total, linha) => {
    const registro = lerRegistro(linha);
    return total + (registro === undefined ? 0 : (lerNumero(registro[campo]) ?? 0));
  }, 0);
}
