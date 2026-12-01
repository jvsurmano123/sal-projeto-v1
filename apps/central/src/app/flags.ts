export type EstadoDaFlag = 'ligada' | 'desligada';

export type Flags = {
  readonly blocoCampo: EstadoDaFlag;
};

export function lerFlags(ambiente: Readonly<Record<string, unknown>>): Flags {
  return {
    blocoCampo: ambiente['VITE_FLAG_BLOCO_CAMPO'] === 'ligada' ? 'ligada' : 'desligada',
  };
}

export const flags = lerFlags(import.meta.env);
