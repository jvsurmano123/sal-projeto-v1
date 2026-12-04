import type {
  DadosDeComprasEVendasDaTelaDeRebanho,
  OperacaoDeAnimaisDaTelaDeRebanho,
  TipoDeOperacaoDaTelaDeRebanho,
} from '@central/aplicacao';
import { formatarDia, mesCurto, type LinhaDoEventoDaPagina, type LinhaDoLoteParaCadastro } from './linhas.ts';
import { lerLista, lerNumero, lerRegistro, lerTexto } from './payloadDoEvento.ts';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

const TIPOS: Readonly<Record<string, TipoDeOperacaoDaTelaDeRebanho>> = {
  compra: 'Compra',
  venda: 'Venda',
  abate: 'Abate',
};

function tipoDaOperacao(tipo: string): TipoDeOperacaoDaTelaDeRebanho | undefined {
  return Object.hasOwn(TIPOS, tipo) ? TIPOS[tipo] : undefined;
}

function linhasDoEvento(evento: LinhaDoEventoDaPagina): ReadonlyArray<Readonly<Record<string, unknown>>> {
  return lerLista(lerRegistro(evento.payload)?.['linhas']).flatMap((linha) => {
    const registro = lerRegistro(linha);
    return registro === undefined ? [] : [registro];
  });
}

function pesoMedioDaLinha(linhas: ReadonlyArray<Readonly<Record<string, unknown>>>): number | null {
  const comPeso = linhas.flatMap((linha) => {
    const peso = lerNumero(linha['pesoMedioKg']);
    const cabecas = lerNumero(linha['cabecas']) ?? 0;
    return peso === undefined || cabecas === 0 ? [] : [{ peso, cabecas }];
  });
  if (comPeso.length === 0) return null;
  const cabecas = comPeso.reduce((total, linha) => total + linha.cabecas, 0);
  return comPeso.reduce((total, linha) => total + linha.peso * linha.cabecas, 0) / cabecas;
}

function pesoDoEvento(
  evento: LinhaDoEventoDaPagina,
  linhas: ReadonlyArray<Readonly<Record<string, unknown>>>,
  cabecas: number,
): number | null {
  const dasLinhas = pesoMedioDaLinha(linhas);
  if (dasLinhas !== null) return Math.round(dasLinhas);
  const payload = lerRegistro(evento.payload);
  const pesoVivo = lerNumero(payload?.['pesoVivoKg']);
  if (pesoVivo !== undefined && cabecas > 0) return Math.round(pesoVivo / cabecas);
  return null;
}

function documentoDoEvento(tipo: TipoDeOperacaoDaTelaDeRebanho, gta: string | undefined): string {
  if (gta !== undefined) return `GTA ${gta}`;
  return tipo === 'Abate' ? 'Romaneio' : '—';
}

function aprovadaDoEvento(situacao: string): 'sim' | 'nao' {
  const pendente = situacao === 'aguardando_aprovacao' || situacao === 'em_revisao' || situacao === 'rejeitado';
  return pendente ? 'nao' : 'sim';
}

function loteDoEvento(payload: ReturnType<typeof lerRegistro>, lotes: ReadonlyMap<string, string>): string {
  const loteId = lerTexto(payload?.['loteId']);
  return (loteId === undefined ? undefined : lotes.get(loteId)) ?? lerTexto(payload?.['novoNome']) ?? 'Lote';
}

function operacaoDoEvento(
  evento: LinhaDoEventoDaPagina,
  lotes: ReadonlyMap<string, string>,
): OperacaoDeAnimaisDaTelaDeRebanho | undefined {
  const tipo = tipoDaOperacao(evento.tipo);
  if (tipo === undefined) return undefined;
  const payload = lerRegistro(evento.payload);
  const linhas = linhasDoEvento(evento);
  const cabecas = linhas.reduce((total, linha) => total + (lerNumero(linha['cabecas']) ?? 0), 0);
  return {
    id: evento.id,
    data: formatarDia(evento.dia_fato),
    mes: mesCurto(evento.dia_fato),
    tipo,
    lote: loteDoEvento(payload, lotes),
    cabecas,
    pesoMedioKg: pesoDoEvento(evento, linhas, cabecas),
    precoArroba: null,
    precoPorAnimal: null,
    frete: null,
    comissao: null,
    documento: documentoDoEvento(tipo, lerTexto(payload?.['gta'])),
    aprovada: aprovadaDoEvento(evento.situacao),
  };
}

function periodosDosEventos(eventos: ReadonlyArray<LinhaDoEventoDaPagina>): ReadonlyArray<string> {
  const anos = [...new Set(eventos.map((evento) => evento.dia_fato.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
  if (anos.length === 0) return ['Todos os anos'];
  return anos.map((ano) => `${ano} · todos os retiros`);
}

export function mapearComprasEVendas(
  eventos: ReadonlyArray<LinhaDoEventoDaPagina>,
  lotes: ReadonlyArray<LinhaDoLoteParaCadastro>,
): DadosDeComprasEVendasDaTelaDeRebanho {
  const mapaDeLotes = new Map(lotes.map((lote) => [lote.id, `${lote.codigo} · ${lote.nome}`]));
  const operacoes = eventos.flatMap((evento) => {
    const operacao = operacaoDoEvento(evento, mapaDeLotes);
    return operacao === undefined ? [] : [operacao];
  });
  return {
    periodos: periodosDosEventos(eventos),
    meses: [...MESES],
    operacoes,
  };
}
