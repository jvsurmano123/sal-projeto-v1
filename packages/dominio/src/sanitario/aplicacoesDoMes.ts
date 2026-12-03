import type { BaixaDeEstoque } from '../compartilhado/baixaDeEstoque.ts';
import type { Cabecas } from '../compartilhado/cabecas.ts';
import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import { marcar } from '../compartilhado/marca.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { CategoriaAnimal, CategoriaDoLote } from '../rebanho/categoriaAnimal.ts';

export const VERSAO_REGRA_DO_SANITARIO_DO_MES = 1;

const DIGITOS_DO_MES = 2;

const DIGITOS_DO_ANO = 4;

export type MesDaAplicacao = { readonly ano: number; readonly mes: MesDoAno };

export type ItemDoCalendarioSanitario = {
  readonly id: string;
  readonly categoria: CategoriaAnimal;
  readonly mes: MesDoAno;
  readonly produtoId: string;
  readonly dosePorCabeca: number;
};

export type LinhaDoLoteNoSanitario = { readonly categoria: CategoriaDoLote; readonly cabecas: Cabecas };

export type LoteNoSanitario = { readonly loteId: string; readonly linhas: ReadonlyArray<LinhaDoLoteNoSanitario> };

export type AplicacaoSanitaria = {
  readonly itemId: string;
  readonly loteId: string;
  readonly dia: DiaDaFazenda;
  readonly produtoId: string;
  readonly cabecas: Cabecas;
};

export type SituacaoDaAplicacao = 'a_fazer' | 'parcial' | 'feita' | 'atrasada';

export type AplicacaoPrevista = {
  readonly itemId: string;
  readonly loteId: string;
  readonly produtoId: string;
  readonly categoria: CategoriaAnimal;
  readonly dosePorCabeca: number;
  readonly cabecasPrevistas: Cabecas;
  readonly cabecasAplicadas: Cabecas;
  readonly faltam: Cabecas;
  readonly situacao: SituacaoDaAplicacao;
};

export type AplicacoesDoLote = { readonly loteId: string; readonly aplicacoes: ReadonlyArray<AplicacaoPrevista> };

export type EntradaDoSanitarioDoMes = {
  readonly mes: MesDaAplicacao;
  readonly hoje: DiaDaFazenda;
  readonly itens: ReadonlyArray<ItemDoCalendarioSanitario>;
  readonly lotes: ReadonlyArray<LoteNoSanitario>;
  readonly aplicacoes: ReadonlyArray<AplicacaoSanitaria>;
};

export type AplicacaoInformada = { readonly dia: DiaDaFazenda; readonly cabecas: Cabecas };

export type AplicacaoRegistrada = {
  readonly aplicacao: AplicacaoSanitaria;
  readonly baixaDeEstoque: BaixaDeEstoque;
};

export type ErroDaAplicacaoSanitaria =
  | { readonly codigo: 'aplicacao_sem_cabecas'; readonly itemId: string; readonly loteId: string }
  | {
      readonly codigo: 'cabecas_acima_do_que_falta';
      readonly itemId: string;
      readonly loteId: string;
      readonly faltam: Cabecas;
      readonly informado: Cabecas;
    };

export function aplicacoesDoMes(entrada: EntradaDoSanitarioDoMes): ReadonlyArray<AplicacoesDoLote> {
  const itensDoMes = entrada.itens.filter((item) => item.mes === entrada.mes.mes);
  return entrada.lotes
    .map((lote) => ({
      loteId: lote.loteId,
      aplicacoes: itensDoMes.flatMap((item) => preverAplicacao(entrada, lote, item)),
    }))
    .filter((lote) => lote.aplicacoes.length > 0);
}

export type PedidoDaAplicacaoPrevista = {
  readonly hoje: DiaDaFazenda;
  readonly item: ItemDoCalendarioSanitario;
  readonly lote: LoteNoSanitario;
  readonly aplicacoes: ReadonlyArray<AplicacaoSanitaria>;
};

export function aplicacaoPrevistaDoLote(pedido: PedidoDaAplicacaoPrevista): AplicacaoPrevista | undefined {
  const { hoje, item, lote, aplicacoes } = pedido;
  const mes = { ano: Number(hoje.slice(0, DIGITOS_DO_ANO)), mes: item.mes };
  return preverAplicacao({ mes, hoje, itens: [item], lotes: [lote], aplicacoes }, lote, item)[0];
}

export function registrarAplicacaoSanitaria(
  prevista: AplicacaoPrevista,
  informada: AplicacaoInformada,
): Resultado<AplicacaoRegistrada, ErroDaAplicacaoSanitaria> {
  const { itemId, loteId, produtoId, faltam } = prevista;
  if (informada.cabecas === 0) {
    return falha({ codigo: 'aplicacao_sem_cabecas', itemId, loteId });
  }
  if (informada.cabecas > faltam) {
    return falha({ codigo: 'cabecas_acima_do_que_falta', itemId, loteId, faltam, informado: informada.cabecas });
  }
  return sucesso({
    aplicacao: { itemId, loteId, dia: informada.dia, produtoId, cabecas: informada.cabecas },
    baixaDeEstoque: {
      insumoId: produtoId,
      quantidade: prevista.dosePorCabeca * informada.cabecas,
      destino: 'sanitario',
      dia: informada.dia,
    },
  });
}

function preverAplicacao(
  entrada: EntradaDoSanitarioDoMes,
  lote: LoteNoSanitario,
  item: ItemDoCalendarioSanitario,
): ReadonlyArray<AplicacaoPrevista> {
  const cabecasPrevistas = somarCabecas(lote.linhas.filter((linha) => linha.categoria === item.categoria));
  if (cabecasPrevistas === 0) {
    return [];
  }
  const cabecasAplicadas = somarCabecas(
    entrada.aplicacoes.filter((aplicacao) => aplicacao.itemId === item.id && aplicacao.loteId === lote.loteId),
  );
  const faltam = marcar<number, 'Cabecas'>(Math.max(0, cabecasPrevistas - cabecasAplicadas));
  return [
    {
      itemId: item.id,
      loteId: lote.loteId,
      produtoId: item.produtoId,
      categoria: item.categoria,
      dosePorCabeca: item.dosePorCabeca,
      cabecasPrevistas,
      cabecasAplicadas,
      faltam,
      situacao: situacaoDaAplicacao(cabecasAplicadas, faltam, entrada),
    },
  ];
}

function somarCabecas(parcelas: ReadonlyArray<{ readonly cabecas: Cabecas }>): Cabecas {
  return marcar<number, 'Cabecas'>(parcelas.reduce((soma, parcela) => soma + parcela.cabecas, 0));
}

function mesJaAcabou(entrada: EntradaDoSanitarioDoMes): boolean {
  const { ano, mes } = entrada.mes;
  const mesDaAplicacao = `${String(ano)}-${String(mes).padStart(DIGITOS_DO_MES, '0')}`;
  return entrada.hoje.slice(0, mesDaAplicacao.length) > mesDaAplicacao;
}

function situacaoDaAplicacao(
  cabecasAplicadas: Cabecas,
  faltam: Cabecas,
  entrada: EntradaDoSanitarioDoMes,
): SituacaoDaAplicacao {
  if (faltam === 0) {
    return 'feita';
  }
  if (mesJaAcabou(entrada)) {
    return 'atrasada';
  }
  return cabecasAplicadas > 0 ? 'parcial' : 'a_fazer';
}
