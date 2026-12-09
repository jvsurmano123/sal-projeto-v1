export type ColunaDaPlanilha = { readonly titulo: string; readonly largura: number };

export type LinhaDaPlanilha = ReadonlyArray<string | number | null>;

export type AbaDaPlanilha = {
  readonly nome: string;
  readonly colunas: ReadonlyArray<ColunaDaPlanilha>;
  readonly linhas: ReadonlyArray<LinhaDaPlanilha>;
};

export async function baixarPlanilhaXlsx(nome: string, abas: ReadonlyArray<AbaDaPlanilha>): Promise<void> {
  const { default: escrever } = await import('write-excel-file/browser');
  const folhas = abas.map((aba) => ({
    sheet: aba.nome,
    columns: aba.colunas.map((coluna) => ({ width: coluna.largura })),
    data: [
      aba.colunas.map((coluna) => ({ value: coluna.titulo, fontWeight: 'bold' as const })),
      ...aba.linhas.map((linha) => linha.map((valor) => (valor === null ? null : { value: valor }))),
    ],
  }));
  await escrever(folhas).toFile(nome);
}

export function nomeDaPlanilha(base: string, dia: string): string {
  return `${base}-${dia}.xlsx`;
}
