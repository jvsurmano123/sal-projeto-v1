import type { CategoriaDoFechamentoDaTelaDeNutricao, DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { calcularFechamentoDeConsumo, type FormulaDoFechamento, type LoteDoFechamento } from '@central/dominio';
import { diasNoMes, formatarDia, nomeDoMes } from './datas.ts';
import { documentoDoFechamento } from './documentoDoFechamento.ts';
import type { LinhaDaFormulaDaPagina } from './formulas.ts';
import type { EntradaDoFechamento } from './tiposDoFechamento.ts';
import { lerNumero, lerRegistro } from '../cliente-rebanho/payloadDoEvento.ts';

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
  const ano = Number(entrada.hoje.slice(0, 4));
  const mes = Number(entrada.hoje.slice(5, 7));
  const dias = diasNoMes(ano, mes);
  const consumo = calcularFechamentoDeConsumo({
    mes,
    dias,
    lotes: lotesDoFechamento(entrada),
    eventos: entrada.eventos.map(({ payload }) => ({ payload })),
    pan: entrada.pan?.versao ?? null,
    formulas: formulasDoFechamento(entrada.formulas),
    tiposDeSuplemento: entrada.tiposDeSuplemento,
    nomesDeSuplemento: entrada.nomesDeSuplemento,
    pesoDoSacoPadrao: entrada.pesoDoSacoPadrao,
  });
  const fora = consumo.categorias.filter((categoria) => categoria.situacao !== 'ok');
  const sacos = entrada.eventos.reduce(
    (total, evento) => total + (lerNumero(lerRegistro(evento.payload)?.['sacos']) ?? 0),
    0,
  );
  const atrasados = entrada.eventos.filter((evento) => evento.sincronizado_em.slice(0, 10) > evento.dia_fato).length;
  const texto = textoDasCategorias(fora);
  return {
    ...consumo,
    avisoDoPan: entrada.pan === null ? `Sem PAN publicado para ${String(ano)}` : null,
    mes: `${nomeDoMes(mes)} ${String(ano)}`,
    dadosAte: formatarDia(`${String(ano)}-${String(mes).padStart(2, '0')}-${String(dias).padStart(2, '0')}`),
    prazoDeEntrega: `10/${String(mes).padStart(2, '0')}`,
    diasDoMes: dias,
    sacos,
    lancamentosAtrasados: atrasados,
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
