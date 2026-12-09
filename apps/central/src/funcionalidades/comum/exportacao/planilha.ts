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

const CARACTERES_PROIBIDOS_NA_ABA = /[\\/?*:[\]]/g;
const TAMANHO_MAXIMO_DO_NOME_DA_ABA = 31;
const NOME_QUANDO_VAZIO = 'Retiro';

export function nomeDeAbaUnico(nome: string, usados: Set<string>): string {
  const base = (nome === '' ? NOME_QUANDO_VAZIO : nome)
    .replace(CARACTERES_PROIBIDOS_NA_ABA, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim()
    .slice(0, TAMANHO_MAXIMO_DO_NOME_DA_ABA)
    .trim();
  const prefixo = base === '' ? NOME_QUANDO_VAZIO : base;
  let candidato = prefixo;
  for (let numero = 2; usados.has(candidato.toLocaleLowerCase('pt-BR')); numero += 1) {
    const sufixo = ` (${String(numero)})`;
    candidato = prefixo.slice(0, TAMANHO_MAXIMO_DO_NOME_DA_ABA - sufixo.length).trim() + sufixo;
  }
  usados.add(candidato.toLocaleLowerCase('pt-BR'));
  return candidato;
}

export function nomeDaPlanilha(base: string, dia: string): string {
  return `${base}-${dia}.xlsx`;
}
