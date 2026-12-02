import type { Cabecas } from '../compartilhado/cabecas.ts';
import { contarDiasEntre, type DiaDaFazenda } from '../compartilhado/datas.ts';
import type { Dias } from '../compartilhado/dias.ts';
import { marcar } from '../compartilhado/marca.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import { quilosDaCelula, type CelulaDoPan, type VersaoDoPan } from './pan.ts';
import { paraGramas, quilosDeGramas, type Quilos } from './quilos.ts';
import { sacosParaQuilos, type PesoDoSaco, type Sacos, type SemPesoDoSaco } from './sacos.ts';

export const VERSAO_REGRA_DA_INSTRUCAO_DE_COCHO = 1;

export const SEM_PLANO = { tipo: 'sem_plano' } as const;

export type SemPlano = typeof SEM_PLANO;

export type CategoriaNoCocho = {
  readonly categoria: CategoriaAnimal;
  readonly cabecas: Cabecas;
  readonly celula: CelulaDoPan;
};

export type PedidoDeInstrucao = {
  readonly categorias: ReadonlyArray<CategoriaNoCocho>;
  readonly dias: Dias;
  readonly pesoDoSaco: PesoDoSaco | SemPesoDoSaco;
};

export type InstrucaoDeCocho =
  | { readonly tipo: 'sem_plano'; readonly categoriasSemPlano: ReadonlyArray<CategoriaAnimal> }
  | {
      readonly tipo: 'instrucao';
      readonly quilos: Quilos;
      readonly sacos: Sacos | SemPesoDoSaco;
      readonly categoriasSemPlano: ReadonlyArray<CategoriaAnimal>;
      readonly versaoDaRegra: typeof VERSAO_REGRA_DA_INSTRUCAO_DE_COCHO;
    };

export type PedidoDeDiasDaInstrucao = {
  readonly ultimaDistribuicao?: DiaDaFazenda;
  readonly hoje: DiaDaFazenda;
  readonly intervaloDaRota: Dias;
};

export type DiasDaInstrucao = {
  readonly dias: Dias;
  readonly origem: 'desde_a_ultima_distribuicao' | 'intervalo_da_rota';
};

const CELULA_SEM_PLANO: CelulaDoPan = { tipo: 'vazia' };

export function celulaDoPan(versao: VersaoDoPan, categoria: CategoriaAnimal, mes: MesDoAno): CelulaDoPan {
  return (
    versao.celulas.find((planejada) => planejada.categoria === categoria && planejada.mes === mes)?.celula ??
    CELULA_SEM_PLANO
  );
}

export function instrucaoDeCocho(pedido: PedidoDeInstrucao): InstrucaoDeCocho {
  const categoriasSemPlano = pedido.categorias
    .filter(({ celula }) => celula.tipo === 'vazia')
    .map(({ categoria }) => categoria);
  if (categoriasSemPlano.length === pedido.categorias.length) {
    return { tipo: 'sem_plano', categoriasSemPlano };
  }
  const gramas = pedido.categorias.reduce((soma, categoria) => soma + gramasDaCategoria(categoria, pedido.dias), 0);
  const quilos = quilosDeGramas(gramas);
  return {
    tipo: 'instrucao',
    quilos,
    sacos: sacosParaQuilos(quilos, pedido.pesoDoSaco),
    categoriasSemPlano,
    versaoDaRegra: VERSAO_REGRA_DA_INSTRUCAO_DE_COCHO,
  };
}

export function diasDaInstrucao(pedido: PedidoDeDiasDaInstrucao): DiasDaInstrucao {
  if (pedido.ultimaDistribuicao === undefined) {
    return { dias: pedido.intervaloDaRota, origem: 'intervalo_da_rota' };
  }
  return {
    dias: marcar<number, 'Dias'>(Math.max(0, contarDiasEntre(pedido.ultimaDistribuicao, pedido.hoje))),
    origem: 'desde_a_ultima_distribuicao',
  };
}

function gramasDaCategoria({ cabecas, celula }: CategoriaNoCocho, dias: Dias): number {
  if (celula.tipo !== 'suplemento') {
    return 0;
  }
  return paraGramas(quilosDaCelula(cabecas, celula.consumo, dias));
}
