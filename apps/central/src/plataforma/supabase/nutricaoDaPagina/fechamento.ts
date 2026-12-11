import type {
  CategoriaDoFechamentoDaTelaDeNutricao,
  DadosDoFechamentoDaTelaDeNutricao,
  MesDoFechamentoDaTelaDeNutricao,
} from '@central/aplicacao';
import { calcularFechamentoDeConsumo, type FormulaDoFechamento, type LoteDoFechamento } from '@central/dominio';
import { diasNoMes, formatarDia, nomeDoMes } from './datas.ts';
import { documentoDoFechamento } from './documentoDoFechamento.ts';
import type { LinhaDaFormulaDaPagina } from './formulas.ts';
import type { EntradaDoFechamento, MesDoFechamento } from './tiposDoFechamento.ts';
import { lerNumero, lerRegistro } from '../cliente-rebanho/payloadDoEvento.ts';

const MESES_DO_ANO = 12;

function suplementosDoPan(entrada: EntradaDoFechamento, mes: number): ReadonlyMap<string, string> {
  const suplementos = new Map<string, string>();
  for (const celula of entrada.pan?.versao.celulas ?? []) {
    if (celula.mes !== mes || celula.celula.tipo !== 'suplemento') continue;
    suplementos.set(celula.categoria, celula.celula.suplemento);
  }
  return suplementos;
}

function chaveDoMes({ ano, mes }: MesDoFechamento): string {
  return `${String(ano)}-${String(mes).padStart(2, '0')}`;
}

function situacaoDoMes(
  mes: MesDoFechamento,
  corrente: MesDoFechamento,
  fechados: ReadonlySet<string>,
): MesDoFechamentoDaTelaDeNutricao['situacao'] {
  if (mes.ano * MESES_DO_ANO + mes.mes > corrente.ano * MESES_DO_ANO + corrente.mes) return 'em_curso';
  return fechados.has(chaveDoMes(mes)) ? 'entregue' : 'rascunho';
}

function mesesDaTela(entrada: EntradaDoFechamento): ReadonlyArray<MesDoFechamentoDaTelaDeNutricao> {
  const corrente = {
    ano: Number(entrada.hoje.slice(0, 4)),
    mes: Number(entrada.hoje.slice(5, 7)),
  };
  const fechados = new Set(entrada.mesesFechados.map(chaveDoMes));
  return entrada.mesesDaFita.map((mes) => ({
    ano: mes.ano,
    mes: mes.mes,
    rotulo: `${nomeDoMes(mes.mes).slice(0, 3)} ${String(mes.ano)}`,
    situacao: situacaoDoMes(mes, corrente, fechados),
  }));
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

function lotesDoFechamento(entrada: EntradaDoFechamento): ReadonlyArray<LoteDoFechamento> {
  return entrada.lotes.map((lote) => ({
    id: lote.id,
    codigo: lote.codigo,
    nome: lote.nome,
    composicao: lote.lote_composicao.map((linha) => ({ cabecas: linha.cabecas, categoria: linha.categoria_animal })),
    cochos: lote.lote_cocho.map((cocho) => ({
      cochoId: cocho.cocho_id,
      suplementoId: cocho.suplemento_id,
      categoriasAtendidas: cocho.categorias_atendidas,
    })),
  }));
}

export function formulasDoFechamento(
  formulas: ReadonlyArray<LinhaDaFormulaDaPagina>,
): ReadonlyArray<FormulaDoFechamento> {
  return formulas.map((formula) => {
    const versao = [...formula.formula_versao].sort((a, b) => b.numero - a.numero)[0];
    return {
      suplementoId: formula.suplemento_id,
      versao:
        versao === undefined
          ? null
          : {
              numero: versao.numero,
              ingredientes: versao.formula_ingrediente.map((ingrediente) => ({
                nome: ingrediente.insumo_fazenda?.nome ?? 'Insumo',
                inclusao: ingrediente.inclusao,
                doCatalogo:
                  ingrediente.insumo_fazenda !== null && ingrediente.insumo_fazenda.insumo_catalogo_id !== null,
              })),
            },
    };
  });
}

export function mapearFechamento(entrada: EntradaDoFechamento): DadosDoFechamentoDaTelaDeNutricao {
  const { ano, mes } = entrada.mesEscolhido;
  const dias = diasNoMes(ano, mes);
  const consumo = calcularFechamentoDeConsumo({
    mes,
    dias,
    lotes: lotesDoFechamento(entrada),
    eventos: entrada.eventos.map(({ payload }) => ({ payload })),
    pan: entrada.pan?.versao ?? null,
    formulas: formulasDoFechamento(entrada.formulas),
    custos: entrada.custos,
    faixasDeTolerancia: [],
    toleranciaPadraoPct: 20,
    distribuicaoPendente: entrada.eventos.some((evento) => evento.situacao !== 'aceito'),
    nomesDeSuplemento: entrada.nomesDeSuplemento,
    pesoDoSacoPadrao: entrada.pesoDoSacoPadrao,
  });
  const suplementos = suplementosDoPan(entrada, mes);
  const categorias = consumo.categorias.map((categoria) => ({
    ...categoria,
    suplementoId: suplementos.get(categoria.id) ?? null,
  }));
  const fora = categorias.filter((categoria) => categoria.situacao !== 'ok');
  const sacos = entrada.eventos.reduce(
    (total, evento) => total + (lerNumero(lerRegistro(evento.payload)?.['sacos']) ?? 0),
    0,
  );
  const atrasados = entrada.eventos.filter((evento) => evento.sincronizado_em.slice(0, 10) > evento.dia_fato).length;
  const texto = textoDasCategorias(fora);
  return {
    ...consumo,
    categorias,
    avisoDoPan: entrada.pan === null ? `Sem PAN publicado para ${String(ano)}` : null,
    mes: `${nomeDoMes(mes)} ${String(ano)}`,
    mesDoFechamento: { ano, mes },
    dadosAte: formatarDia(`${String(ano)}-${String(mes).padStart(2, '0')}-${String(dias).padStart(2, '0')}`),
    prazoDeEntrega: `10/${String(mes).padStart(2, '0')}`,
    diasDoMes: dias,
    sacos,
    lancamentosAtrasados: atrasados,
    meses: mesesDaTela(entrada),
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
