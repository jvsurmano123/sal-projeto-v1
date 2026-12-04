import type {
  CategoriaDoFechamentoDaTelaDeNutricao,
  DadosDoFechamentoDaTelaDeNutricao,
  SituacaoDaCategoriaDaTelaDeNutricao,
} from '@central/aplicacao';
import { diasNoMes, formatarDia, nomeDoMes } from './datas.ts';
import type { PanPublicado } from './pan.ts';
import { documentoDoFechamento } from './documentoDoFechamento.ts';
import { distribuirDosEventos, type KgPorCategoria } from './distribuicaoDoFechamento.ts';
import { sugestaoDoAjuste } from './sugestaoDoFechamento.ts';
import { categoriasDoLote } from './categoriasDoFechamento.ts';
import type { Categoria, EntradaDoFechamento, LinhaDoLoteDoFechamento } from './tiposDoFechamento.ts';
import { lerNumero, lerRegistro } from '../cliente-rebanho/payloadDoEvento.ts';

type Alvo = { readonly alvo: number; readonly suplemento: string | null; readonly suplementoId: string | null };

const TOLERANCIA_MINERAL = 15;
const TOLERANCIA_PADRAO = 20;
const GRAMAS_POR_QUILO = 1000;

function cabecasPorCategoria(lotes: ReadonlyArray<LinhaDoLoteDoFechamento>): ReadonlyMap<string, number> {
  const cabecas = new Map<string, number>();
  for (const lote of lotes) {
    for (const linha of lote.lote_composicao) {
      const categoria = linha.categoria_animal;
      if (categoria === null || categoria.codigo === 'a_revisar') continue;
      cabecas.set(categoria.id, (cabecas.get(categoria.id) ?? 0) + linha.cabecas);
    }
  }
  return cabecas;
}

function alvosDoPan(pan: PanPublicado | null, mes: number): ReadonlyMap<string, Alvo> {
  const alvos = new Map<string, Alvo>();
  for (const celula of pan?.versao.celulas ?? []) {
    if (celula.mes !== mes) continue;
    const suplementoId = celula.celula.tipo === 'suplemento' ? celula.celula.suplemento : null;
    const alvo = celula.celula.tipo === 'suplemento' ? celula.celula.consumo : 0;
    alvos.set(celula.categoria, { alvo, suplemento: suplementoId, suplementoId });
  }
  return alvos;
}

function nomeDoSuplemento(nomes: ReadonlyMap<string, string>, suplementoId: string | null): string {
  if (suplementoId === null) return 'Sem suplemento';
  return nomes.get(suplementoId) ?? 'Suplemento';
}

function custoDoSuplemento(pan: PanPublicado | null, suplementoId: string | null): number | undefined {
  const custo = pan?.versao.suplementos.find(({ suplemento }) => suplemento === suplementoId)?.custoPorKg;
  return typeof custo === 'number' ? custo : undefined;
}

function toleranciaDaCategoria(suplementoId: string | null, tipos: ReadonlyMap<string, string>): number {
  return suplementoId !== null && tipos.get(suplementoId) === 'mineral' ? TOLERANCIA_MINERAL : TOLERANCIA_PADRAO;
}

function situacaoDaCategoria(real: number, alvo: number, tolerancia: number): SituacaoDaCategoriaDaTelaDeNutricao {
  if (alvo === 0) return 'ok';
  const variacao = Math.abs((real / alvo - 1) * 100);
  if (variacao <= tolerancia) return 'ok';
  return variacao <= tolerancia * 2 ? 'warning' : 'danger';
}

function lotesDaCategoria({
  categoria,
  entrada,
  quilos,
  dias,
  alvo,
}: {
  readonly categoria: Categoria;
  readonly entrada: EntradaDoFechamento;
  readonly quilos: KgPorCategoria | undefined;
  readonly dias: number;
  readonly alvo: number;
}) {
  return entrada.lotes.flatMap((lote) => {
    const cabecas = lote.lote_composicao
      .filter((linha) => linha.categoria_animal?.id === categoria.id)
      .reduce((total, linha) => total + linha.cabecas, 0);
    if (cabecas === 0) return [];
    const kg = quilos?.porLote.get(lote.id) ?? 0;
    return [
      {
        id: lote.codigo,
        nome: lote.nome,
        cabecas,
        cocho: lote.lote_cocho.length === 0 ? 'sem cocho' : 'cocho do lote',
        realGramas: Math.round((kg / cabecas / dias) * GRAMAS_POR_QUILO),
        alvoGramas: alvo,
      },
    ];
  });
}

function categoriaDoFechamento({
  entrada,
  id,
  total,
  alvos,
  quilos,
  dias,
}: {
  readonly entrada: EntradaDoFechamento;
  readonly id: string;
  readonly total: number;
  readonly alvos: ReadonlyMap<string, Alvo>;
  readonly quilos: ReadonlyMap<string, KgPorCategoria>;
  readonly dias: number;
}): CategoriaDoFechamentoDaTelaDeNutricao {
  const categoria = entrada.lotes.flatMap(categoriasDoLote).find((candidata) => candidata.id === id) ?? {
    id,
    codigo: id,
    nome: 'Categoria',
  };
  const alvo = alvos.get(categoria.codigo) ?? { alvo: 0, suplemento: null, suplementoId: null };
  const kg = quilos.get(id)?.total ?? 0;
  const real = total === 0 ? 0 : (kg / total / dias) * GRAMAS_POR_QUILO;
  const custo = custoDoSuplemento(entrada.pan, alvo.suplementoId);
  const tolerancia = toleranciaDaCategoria(alvo.suplementoId, entrada.tiposDeSuplemento);
  return {
    id: categoria.codigo,
    nome: categoria.nome,
    suplemento: nomeDoSuplemento(entrada.nomesDeSuplemento, alvo.suplementoId),
    cabecas: total,
    alvoGramas: alvo.alvo,
    realGramas: Math.round(real),
    toleranciaPct: tolerancia,
    custoRealCabDia: custo === undefined ? 0 : (real / GRAMAS_POR_QUILO) * custo,
    custoPlanejadoCabDia: custo === undefined ? 0 : (alvo.alvo / GRAMAS_POR_QUILO) * custo,
    situacao: situacaoDaCategoria(real, alvo.alvo, tolerancia),
    lotes: lotesDaCategoria({ categoria, entrada, quilos: quilos.get(id), dias, alvo: alvo.alvo }),
  };
}

function textoDasCategorias(fora: ReadonlyArray<CategoriaDoFechamentoDaTelaDeNutricao>): string {
  if (fora.length === 0) return 'Todas as categorias dentro da tolerância.';
  return fora
    .map(
      (categoria) =>
        `${categoria.nome} ${String(categoria.realGramas)} g/cab/dia (alvo ${String(categoria.alvoGramas)})`,
    )
    .join(' · ');
}

export function mapearFechamento(entrada: EntradaDoFechamento): DadosDoFechamentoDaTelaDeNutricao {
  const ano = Number(entrada.hoje.slice(0, 4));
  const mes = Number(entrada.hoje.slice(5, 7));
  const dias = diasNoMes(ano, mes);
  const cabecas = cabecasPorCategoria(entrada.lotes);
  const alvos = alvosDoPan(entrada.pan, mes);
  const quilos = distribuirDosEventos(entrada);
  const categorias = [...cabecas.entries()].map(([id, total]) =>
    categoriaDoFechamento({ entrada, id, total, alvos, quilos, dias }),
  );
  const suplementoPorCategoria = new Map<string, string | null>(
    categorias.map((categoria) => [categoria.id, alvos.get(categoria.id)?.suplementoId ?? null]),
  );
  const fora = categorias.filter((categoria) => categoria.situacao !== 'ok');
  const distribuidoKg = [...quilos.values()].reduce((total, categoria) => total + categoria.total, 0);
  const sacos = entrada.eventos.reduce(
    (total, evento) => total + (lerNumero(lerRegistro(evento.payload)?.['sacos']) ?? 0),
    0,
  );
  const atrasados = entrada.eventos.filter((evento) => evento.sincronizado_em.slice(0, 10) > evento.dia_fato).length;
  const texto = textoDasCategorias(fora);
  return {
    podeVerReais: categorias.some((categoria) => categoria.custoPlanejadoCabDia > 0) ? 'sim' : 'nao',
    mes: `${nomeDoMes(mes)} ${String(ano)}`,
    dadosAte: formatarDia(`${String(ano)}-${String(mes).padStart(2, '0')}-${String(dias).padStart(2, '0')}`),
    prazoDeEntrega: `10/${String(mes).padStart(2, '0')}`,
    diasDoMes: dias,
    distribuidoKg,
    sacos,
    lancamentosAtrasados: atrasados,
    situacaoDoTotal: categorias.some((categoria) => categoria.situacao === 'danger')
      ? 'danger'
      : categorias.some((categoria) => categoria.situacao === 'warning')
        ? 'warning'
        : 'ok',
    categorias,
    sugestao: sugestaoDoAjuste(entrada.formulas, categorias, suplementoPorCategoria),
    documento: documentoDoFechamento({
      versoes: entrada.versoes,
      pessoas: entrada.pessoas,
      mes,
      ano,
      textoDasCategorias: texto,
    }),
  };
}

export type {
  Categoria,
  EntradaDoFechamento,
  LinhaDaDistribuicao,
  LinhaDaVersaoDoFechamento,
  LinhaDoLoteDoFechamento,
  PessoaDaFazenda,
} from './tiposDoFechamento.ts';
