import { ehDepoisDe, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { paraGramas, quilosDeGramas, type Quilos } from '../nutricao/quilos.ts';
import type { Sacos } from '../nutricao/sacos.ts';
import { SALDO_VAZIO, type SaldoDoInsumo } from './saldoDoInsumo.ts';
import { VERSAO_REGRA_DO_ESTOQUE } from './versaoDaRegra.ts';

export type IngredienteDaFormula = { readonly insumoId: string; readonly quilosPorSaco: Quilos };

export type VersaoDaFormula = {
  readonly versao: number;
  readonly vigenteDesde: DiaDaFazenda;
  readonly ingredientes: ReadonlyArray<IngredienteDaFormula>;
};

export type SaldosDosIngredientes = Readonly<Partial<Record<string, SaldoDoInsumo>>>;

export type CamadaDoProdutoPronto = {
  readonly versaoDaFormula: number;
  readonly sacos: Sacos;
  readonly produzidaEm: DiaDaFazenda;
};

export type ProdutoPronto = { readonly camadas: ReadonlyArray<CamadaDoProdutoPronto> };

export type PedidoDeBatida = {
  readonly ingredientes: SaldosDosIngredientes;
  readonly produtoPronto: ProdutoPronto;
  readonly versoes: ReadonlyArray<VersaoDaFormula>;
  readonly sacos: Sacos;
  readonly dia: DiaDaFazenda;
};

export type ConsumoDoIngrediente = { readonly insumoId: string; readonly quilos: Quilos };

export type FaltaDeIngrediente = {
  readonly insumoId: string;
  readonly necessario: Quilos;
  readonly disponivel: Quilos;
};

export type Batida = {
  readonly ingredientes: SaldosDosIngredientes;
  readonly produtoPronto: ProdutoPronto;
  readonly consumo: ReadonlyArray<ConsumoDoIngrediente>;
  readonly versaoDaFormula: number;
  readonly versaoDaRegra: typeof VERSAO_REGRA_DO_ESTOQUE;
};

export type ErroDaBatida =
  | { readonly codigo: 'batida_sem_sacos' }
  | { readonly codigo: 'sem_formula_vigente'; readonly dia: DiaDaFazenda }
  | { readonly codigo: 'ingrediente_insuficiente'; readonly faltas: ReadonlyArray<FaltaDeIngrediente> };

export type ConsumoDaCamada = { readonly versaoDaFormula: number; readonly sacos: Sacos };

export type BaixaDoProdutoPronto = {
  readonly produtoPronto: ProdutoPronto;
  readonly consumo: ReadonlyArray<ConsumoDaCamada>;
  readonly versaoDaRegra: typeof VERSAO_REGRA_DO_ESTOQUE;
};

export type ErroDaBaixaDoProdutoPronto =
  | { readonly codigo: 'distribuicao_sem_sacos' }
  | { readonly codigo: 'produto_pronto_insuficiente'; readonly pedido: Sacos; readonly disponivel: Sacos };

export const PRODUTO_PRONTO_VAZIO: ProdutoPronto = { camadas: [] };

export function versaoDaFormulaNoDia(
  versoes: ReadonlyArray<VersaoDaFormula>,
  dia: DiaDaFazenda,
): VersaoDaFormula | undefined {
  return versoes
    .filter((versao) => !ehDepoisDe(versao.vigenteDesde, dia))
    .reduce<VersaoDaFormula | undefined>(
      (vigente, versao) => (vigente === undefined || ehMaisRecente(versao, vigente) ? versao : vigente),
      undefined,
    );
}

export function registrarBatida(pedido: PedidoDeBatida): Resultado<Batida, ErroDaBatida> {
  if (pedido.sacos === 0) {
    return falha({ codigo: 'batida_sem_sacos' });
  }
  const formula = versaoDaFormulaNoDia(pedido.versoes, pedido.dia);
  if (formula === undefined) {
    return falha({ codigo: 'sem_formula_vigente', dia: pedido.dia });
  }
  const consumo = formula.ingredientes.map((ingrediente) => ({
    insumoId: ingrediente.insumoId,
    quilos: quilosDeGramas(paraGramas(ingrediente.quilosPorSaco) * pedido.sacos),
  }));
  const conferidos = consumo.map((item) => conferirIngrediente(item, pedido.ingredientes));
  const faltas = conferidos.flatMap(faltaDoIngrediente);
  if (faltas.length > 0) {
    return falha({ codigo: 'ingrediente_insuficiente', faltas });
  }
  return sucesso({
    ingredientes: conferidos.reduce(baixarIngrediente, pedido.ingredientes),
    produtoPronto: {
      camadas: [
        ...pedido.produtoPronto.camadas,
        { versaoDaFormula: formula.versao, sacos: pedido.sacos, produzidaEm: pedido.dia },
      ],
    },
    consumo,
    versaoDaFormula: formula.versao,
    versaoDaRegra: VERSAO_REGRA_DO_ESTOQUE,
  });
}

export function baixarProdutoPronto(
  produtoPronto: ProdutoPronto,
  sacos: Sacos,
): Resultado<BaixaDoProdutoPronto, ErroDaBaixaDoProdutoPronto> {
  if (sacos === 0) {
    return falha({ codigo: 'distribuicao_sem_sacos' });
  }
  const disponivel = produtoPronto.camadas.reduce((soma, camada) => soma + camada.sacos, 0);
  if (sacos > disponivel) {
    return falha({ codigo: 'produto_pronto_insuficiente', pedido: sacos, disponivel: paraSacos(disponivel) });
  }
  const consumo: ConsumoDaCamada[] = [];
  const camadas: CamadaDoProdutoPronto[] = [];
  let faltam: number = sacos;
  for (const camada of produtoPronto.camadas) {
    const tirados = Math.min(faltam, camada.sacos);
    faltam -= tirados;
    if (tirados > 0) {
      consumo.push({ versaoDaFormula: camada.versaoDaFormula, sacos: paraSacos(tirados) });
    }
    if (camada.sacos > tirados) {
      camadas.push({ ...camada, sacos: paraSacos(camada.sacos - tirados) });
    }
  }
  return sucesso({ produtoPronto: { camadas }, consumo, versaoDaRegra: VERSAO_REGRA_DO_ESTOQUE });
}

function ehMaisRecente(versao: VersaoDaFormula, referencia: VersaoDaFormula): boolean {
  return (
    ehDepoisDe(versao.vigenteDesde, referencia.vigenteDesde) ||
    (versao.vigenteDesde === referencia.vigenteDesde && versao.versao > referencia.versao)
  );
}

type IngredienteConferido = {
  readonly consumo: ConsumoDoIngrediente;
  readonly saldo: SaldoDoInsumo;
  readonly gramasRestantes: number;
};

function conferirIngrediente(consumo: ConsumoDoIngrediente, saldos: SaldosDosIngredientes): IngredienteConferido {
  const saldo = saldos[consumo.insumoId] ?? SALDO_VAZIO;
  return { consumo, saldo, gramasRestantes: paraGramas(saldo.quilos) - paraGramas(consumo.quilos) };
}

function faltaDoIngrediente({
  consumo,
  saldo,
  gramasRestantes,
}: IngredienteConferido): ReadonlyArray<FaltaDeIngrediente> {
  if (gramasRestantes >= 0) {
    return [];
  }
  return [{ insumoId: consumo.insumoId, necessario: consumo.quilos, disponivel: saldo.quilos }];
}

function baixarIngrediente(
  saldos: SaldosDosIngredientes,
  { consumo, saldo, gramasRestantes }: IngredienteConferido,
): SaldosDosIngredientes {
  return { ...saldos, [consumo.insumoId]: { ...saldo, quilos: quilosDeGramas(gramasRestantes) } };
}

function paraSacos(quantidade: number): Sacos {
  return marcar<number, 'Sacos'>(quantidade);
}
