export const NOME_DO_LANCAMENTO: Readonly<Record<string, string>> = {
  lote_criado: 'Lote criado',
  compra: 'Compra de animais',
  venda: 'Venda',
  abate: 'Abate',
  transferencia: 'Transferência',
  transferencia_fazenda: 'Transferência entre fazendas',
  nascimento: 'Nascimento',
  morte: 'Morte',
  desmama: 'Desmama',
  mudanca_categoria: 'Mudança de categoria',
  pesagem: 'Pesagem',
  cocho_configurado: 'Cocho configurado',
  distribuicao: 'Distribuição',
  batida: 'Batida',
  estoque_entrada: 'Entrada no estoque',
  estoque_baixa: 'Baixa no estoque',
  estoque_ajuste: 'Ajuste de estoque',
  aplicacao_sanitaria: 'Aplicação sanitária',
  trato_executado: 'Trato executado',
  avaliacao_pasto: 'Avaliação de pasto',
  chuva: 'Chuva',
  vedacao: 'Vedação de pasto',
  lote_encerrado: 'Lote encerrado',
  contagem_ajustada: 'Contagem ajustada',
  correcao: 'Correção',
  anulacao: 'Anulação',
  acao_feita: 'Ação feita',
  acao_comentada: 'Ação comentada',
  pop_lido: 'POP lido',
};

const PALAVRA_DO_AGREGADO: Readonly<Record<string, string>> = {
  lote: 'o lote',
  pasto: 'o pasto',
  insumo: 'o estoque de insumo',
  suplemento: 'o estoque de suplemento',
  retiro: 'o retiro',
  acao: 'a ação',
  fazenda: 'a fazenda',
};

const UNIDADES: ReadonlyArray<readonly [string, string]> = [
  ['sacos', 'sacos'],
  ['cabecas', 'cabeças'],
  ['milimetros', 'mm'],
  ['quilos', 'kg'],
];

export function numeroDo(payload: unknown, campo: string): number | null {
  if (typeof payload !== 'object' || payload === null || !(campo in payload)) return null;
  const valor: unknown = Reflect.get(payload, campo);
  return typeof valor === 'number' ? valor : null;
}

export function nomeDoLancamento(tipo: string): string {
  return NOME_DO_LANCAMENTO[tipo] ?? 'Lançamento';
}

export function resumoDoLancamento(tipo: string, payload: unknown): string {
  for (const [campo, unidade] of UNIDADES) {
    const valor = numeroDo(payload, campo);
    if (valor !== null) return `${nomeDoLancamento(tipo)} · ${valor.toLocaleString('pt-BR')} ${unidade}`;
  }
  return nomeDoLancamento(tipo);
}

export function textoDosAgregados(agregados: ReadonlyArray<string>): string {
  const palavras = [...new Set(agregados.map((agregado) => PALAVRA_DO_AGREGADO[agregado.split(':')[0] ?? '']))];
  const conhecidas = palavras.filter((palavra) => palavra !== undefined);
  return conhecidas.length === 0 ? 'os mesmos dados' : conhecidas.join(', ');
}
