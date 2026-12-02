export type EstadoDaFlag = 'ligada' | 'desligada';

export type Flags = {
  readonly blocoCampo: EstadoDaFlag;
  readonly nucleo: EstadoDaFlag;
};

export function lerFlags(ambiente: Readonly<Record<string, unknown>>): Flags {
  return {
    blocoCampo: ambiente['VITE_FLAG_BLOCO_CAMPO'] === 'ligada' ? 'ligada' : 'desligada',
    nucleo: ambiente['VITE_FLAG_NUCLEO'] === 'ligada' ? 'ligada' : 'desligada',
  };
}

export const flags = lerFlags(import.meta.env);
