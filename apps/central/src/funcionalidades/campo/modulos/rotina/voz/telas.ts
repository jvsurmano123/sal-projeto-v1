export type TelaDaVoz = { readonly rotulo: string; readonly caminho: string };

const TELAS: Readonly<Record<string, TelaDaVoz>> = {
  avaliacao: { rotulo: 'Avaliação de pasto', caminho: 'pasto/avaliacao' },
  chuva: { rotulo: 'Chuva', caminho: 'pasto/chuva' },
  vedacao: { rotulo: 'Vedação de pasto', caminho: 'pasto/vedacao' },
  sanitario: { rotulo: 'Sanitário', caminho: 'sanitario' },
  tratos: { rotulo: 'Tratos', caminho: 'tratos' },
  acoes: { rotulo: 'Ações', caminho: 'acoes' },
  distribuicao: { rotulo: 'Distribuição', caminho: 'distribuicao' },
  batida: { rotulo: 'Batida', caminho: 'batida' },
  estoque: { rotulo: 'Estoque', caminho: 'estoque' },
  rebanho: { rotulo: 'Rebanho', caminho: 'rebanho' },
};

const GERAL: TelaDaVoz = { rotulo: 'Qualquer lançamento', caminho: '' };

export function telaDaVoz(chave: string | null): TelaDaVoz {
  return (chave === null ? undefined : TELAS[chave]) ?? GERAL;
}

export function cronometro(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  return `${String(minutos)}:${String(segundos % 60).padStart(2, '0')}`;
}
