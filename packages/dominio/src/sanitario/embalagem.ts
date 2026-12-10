export type DosePorCabeca = {
  readonly dose: number;
  readonly cabecas: number;
};

export type DoseComEmbalagem = DosePorCabeca & { readonly embalagem?: number | null };

export function quantidadeDaDose({ dose, cabecas }: DosePorCabeca): number {
  return dose * cabecas;
}

export function quantidadeEmEmbalagens({ dose, cabecas, embalagem }: DoseComEmbalagem): number | null {
  if (embalagem === null || embalagem === undefined || !(embalagem > 0)) return null;
  const total = quantidadeDaDose({ dose, cabecas });
  if (total === 0) return 0;
  return Math.ceil(total / embalagem);
}
