import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type SituacaoDaEntradaDoPlano = 'planejada' | 'realizada' | 'cancelada';

export type EntradaDoPlanoTatico = {
  readonly id: string;
  readonly categoriaId: string | null;
  readonly sistemaId: string;
  readonly data: string;
  readonly cabecas: number;
  readonly dias: number;
  readonly situacao: SituacaoDaEntradaDoPlano;
  readonly cabecasReais: number | null;
  readonly pesoMedioKg?: number | null;
};

export type SistemaDoPlanoTatico = {
  readonly id: string;
  readonly nome: string;
  readonly diasPadrao: number | null;
  readonly capacidade: number | null;
  readonly ativo: boolean;
};

export type PlanoTaticoInformado = {
  readonly capacidadeDoConfinamento: number;
  readonly sistemas: ReadonlyArray<SistemaDoPlanoTatico>;
  readonly entradas: ReadonlyArray<EntradaDoPlanoTatico>;
};

export type LoteQueEntrouNaTerminacao = {
  readonly sistemaId: string;
  readonly data: string;
  readonly cabecas: number;
  readonly categoriaId?: string | null;
};

export type ErroDoPlanoTatico =
  | { readonly codigo: 'entrada_sem_categoria'; readonly entradaId: string }
  | { readonly codigo: 'categoria_fora_do_padrao'; readonly entradaId: string; readonly categoriaId: string }
  | { readonly codigo: 'entrada_com_cabecas_invalidas'; readonly entradaId: string; readonly cabecas: number }
  | { readonly codigo: 'entrada_sem_sistema'; readonly entradaId: string; readonly sistemaId: string }
  | {
      readonly codigo: 'entrada_acima_da_capacidade';
      readonly entradaId: string;
      readonly sistemaId: string;
      readonly cabecas: number;
      readonly capacidade: number;
    }
  | {
      readonly codigo: 'sistema_acima_da_capacidade';
      readonly sistemaId: string;
      readonly cabecas: number;
      readonly capacidade: number;
    };

function entradasQueContam(entradas: ReadonlyArray<EntradaDoPlanoTatico>) {
  return entradas.filter((entrada) => entrada.situacao !== 'cancelada');
}

function sistemasAtivos(sistemas: ReadonlyArray<SistemaDoPlanoTatico>) {
  return new Map(sistemas.map((sistema) => [sistema.id, sistema]));
}

function erroDaCategoria(
  entrada: EntradaDoPlanoTatico,
  categoriasPermitidas: ReadonlyArray<string>,
): ErroDoPlanoTatico | undefined {
  if (entrada.categoriaId === null || entrada.categoriaId === '') {
    return { codigo: 'entrada_sem_categoria', entradaId: entrada.id };
  }
  return categoriasPermitidas.includes(entrada.categoriaId)
    ? undefined
    : { codigo: 'categoria_fora_do_padrao', entradaId: entrada.id, categoriaId: entrada.categoriaId };
}

function erroDaCapacidade(
  entrada: EntradaDoPlanoTatico,
  sistema: SistemaDoPlanoTatico | undefined,
): ErroDoPlanoTatico | undefined {
  if (sistema === undefined)
    return { codigo: 'entrada_sem_sistema', entradaId: entrada.id, sistemaId: entrada.sistemaId };
  if (sistema.capacidade !== null && entrada.cabecas > sistema.capacidade) {
    return {
      codigo: 'entrada_acima_da_capacidade',
      entradaId: entrada.id,
      sistemaId: entrada.sistemaId,
      cabecas: entrada.cabecas,
      capacidade: sistema.capacidade,
    };
  }
  return undefined;
}

function erroDaEntrada(
  entrada: EntradaDoPlanoTatico,
  categoriasPermitidas: ReadonlyArray<string>,
  sistemas: ReadonlyMap<string, SistemaDoPlanoTatico>,
): ErroDoPlanoTatico | undefined {
  const daCategoria = erroDaCategoria(entrada, categoriasPermitidas);
  if (daCategoria !== undefined) return daCategoria;
  if (!Number.isInteger(entrada.cabecas) || entrada.cabecas < 1) {
    return { codigo: 'entrada_com_cabecas_invalidas', entradaId: entrada.id, cabecas: entrada.cabecas };
  }
  return erroDaCapacidade(entrada, sistemas.get(entrada.sistemaId));
}

function erroDoSistema(sistema: SistemaDoPlanoTatico, entradas: ReadonlyArray<EntradaDoPlanoTatico>) {
  if (sistema.capacidade === null) return undefined;
  const cabecas = entradas
    .filter((entrada) => entrada.sistemaId === sistema.id)
    .reduce((soma, entrada) => soma + entrada.cabecas, 0);
  return cabecas > sistema.capacidade
    ? { codigo: 'sistema_acima_da_capacidade' as const, sistemaId: sistema.id, cabecas, capacidade: sistema.capacidade }
    : undefined;
}

export function validarPlanoTatico(
  plano: PlanoTaticoInformado,
  categoriasPermitidas: ReadonlyArray<string>,
): Resultado<PlanoTaticoInformado, ErroDoPlanoTatico> {
  const sistemas = sistemasAtivos(plano.sistemas);
  const contam = entradasQueContam(plano.entradas);
  for (const entrada of contam) {
    const erro = erroDaEntrada(entrada, categoriasPermitidas, sistemas);
    if (erro !== undefined) return falha(erro);
  }
  for (const sistema of plano.sistemas) {
    const erro = erroDoSistema(sistema, contam);
    if (erro !== undefined) return falha(erro);
  }
  return sucesso(plano);
}

function chaveDaEntrada(entrada: { readonly sistemaId: string; readonly data: string }) {
  return `${entrada.sistemaId}|${entrada.data}`;
}

export function entradasComRealizado(
  entradas: ReadonlyArray<EntradaDoPlanoTatico>,
  lotes: ReadonlyArray<LoteQueEntrouNaTerminacao>,
): ReadonlyArray<EntradaDoPlanoTatico> {
  const porChave = new Map(lotes.map((lote) => [chaveDaEntrada(lote), lote]));
  return entradas.map((entrada) => {
    if (entrada.situacao !== 'planejada') return entrada;
    const lote = porChave.get(chaveDaEntrada(entrada));
    if (lote === undefined) return entrada;
    return { ...entrada, situacao: 'realizada' as const, cabecasReais: lote.cabecas };
  });
}

export function totalPlanejadoPorSistema(entradas: ReadonlyArray<EntradaDoPlanoTatico>) {
  return entradasQueContam(entradas).reduce<Record<string, number>>(
    (mapa, entrada) => ({ ...mapa, [entrada.sistemaId]: (mapa[entrada.sistemaId] ?? 0) + entrada.cabecas }),
    {},
  );
}
