import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

const TOTAL_DA_COMPOSICAO = 100;
const TOLERANCIA_DA_COMPOSICAO = 1e-6;
const CASAS_DAS_TONELADAS = 10_000;
const QUILOS_POR_TONELADA = 1000;

export type ComposicaoDaFase = Readonly<Record<string, number>>;

export type FaseDaDieta = {
  readonly nome: string;
  readonly dias: number;
  readonly kgPorCabecaDia: number;
  readonly composicaoPct: ComposicaoDaFase;
};

export type SistemaDaDieta = {
  readonly id: string;
  readonly nome: string;
  readonly descricao: string;
  readonly ingredientes: readonly string[];
  readonly fases: readonly FaseDaDieta[];
  readonly entradas: number;
  readonly origemDasEntradas: string;
  readonly periodo: string;
  readonly comprarAte: Readonly<Record<string, string>>;
};

export type DietaPlanejadaInformada = { readonly sistemas: readonly SistemaDaDieta[] };

export type NecessidadeDoIngrediente = { readonly ingrediente: string; readonly toneladas: number };

export type ErroDaDietaPlanejada =
  | { readonly codigo: 'dieta_sem_sistema' }
  | { readonly codigo: 'sistema_sem_fase'; readonly sistemaId: string }
  | { readonly codigo: 'fase_com_dias_invalidos'; readonly sistemaId: string; readonly fase: string }
  | { readonly codigo: 'fase_com_consumo_invalido'; readonly sistemaId: string; readonly fase: string }
  | {
      readonly codigo: 'composicao_nao_soma_100';
      readonly sistemaId: string;
      readonly fase: string;
      readonly soma: number;
    }
  | {
      readonly codigo: 'ingrediente_sem_composicao';
      readonly sistemaId: string;
      readonly fase: string;
      readonly ingrediente: string;
    }
  | {
      readonly codigo: 'composicao_com_ingrediente_desconhecido';
      readonly sistemaId: string;
      readonly fase: string;
      readonly ingrediente: string;
    };

type Registro = Readonly<Record<string, unknown>>;

function ehRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

function numero(valor: unknown): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
}

function nomes(valor: unknown): ReadonlyArray<string> {
  return lista(valor).filter((item): item is string => typeof item === 'string');
}

function composicaoDe(valor: unknown): ComposicaoDaFase {
  if (!ehRegistro(valor)) return {};
  return Object.fromEntries(
    Object.entries(valor).flatMap(([ingrediente, percentual]) =>
      typeof percentual === 'number' && Number.isFinite(percentual) ? [[ingrediente, percentual] as const] : [],
    ),
  );
}

function datasDeCompra(valor: unknown): Readonly<Record<string, string>> {
  if (!ehRegistro(valor)) return {};
  return Object.fromEntries(
    Object.entries(valor).flatMap(([ingrediente, data]) =>
      typeof data === 'string' ? [[ingrediente, data] as const] : [],
    ),
  );
}

function somaDaComposicao(composicao: Registro): number {
  return Object.values(composicao).reduce<number>(
    (soma, percentual) => (typeof percentual === 'number' && Number.isFinite(percentual) ? soma + percentual : soma),
    0,
  );
}

function diasValidos(dias: unknown): dias is number {
  return typeof dias === 'number' && Number.isInteger(dias) && dias > 0;
}

function consumoValido(consumo: unknown): consumo is number {
  return typeof consumo === 'number' && Number.isFinite(consumo) && consumo > 0;
}

type LocalDaFase = { readonly sistemaId: string; readonly fase: string };

function validarComposicao(
  composicao: Registro,
  local: LocalDaFase,
  ingredientes: ReadonlyArray<string>,
): ErroDaDietaPlanejada | undefined {
  const soma = somaDaComposicao(composicao);
  if (Math.abs(soma - TOTAL_DA_COMPOSICAO) > TOLERANCIA_DA_COMPOSICAO) {
    return { codigo: 'composicao_nao_soma_100', ...local, soma };
  }
  const semComposicao = ingredientes.find((ingrediente) => !(ingrediente in composicao));
  if (semComposicao !== undefined) {
    return { codigo: 'ingrediente_sem_composicao', ...local, ingrediente: semComposicao };
  }
  const desconhecido = Object.keys(composicao).find((chave) => !ingredientes.includes(chave));
  if (desconhecido !== undefined) {
    return { codigo: 'composicao_com_ingrediente_desconhecido', ...local, ingrediente: desconhecido };
  }
  return undefined;
}

function lerFase(
  faseBruta: unknown,
  sistemaId: string,
  ingredientes: ReadonlyArray<string>,
): Resultado<FaseDaDieta, ErroDaDietaPlanejada> {
  const fase: Registro = ehRegistro(faseBruta) ? faseBruta : {};
  const local: LocalDaFase = { sistemaId, fase: texto(fase['nome']) };
  const dias = fase['dias'];
  if (!diasValidos(dias)) return falha({ codigo: 'fase_com_dias_invalidos', ...local });
  const consumo = fase['kgPorCabecaDia'];
  if (!consumoValido(consumo)) return falha({ codigo: 'fase_com_consumo_invalido', ...local });
  const composicaoDoPayload = fase['composicaoPct'];
  const composicao: Registro = ehRegistro(composicaoDoPayload) ? composicaoDoPayload : {};
  const erro = validarComposicao(composicao, local, ingredientes);
  if (erro !== undefined) return falha(erro);
  return sucesso({ nome: local.fase, dias, kgPorCabecaDia: consumo, composicaoPct: composicaoDe(composicao) });
}

function lerSistema(sistemaBruto: unknown): Resultado<SistemaDaDieta, ErroDaDietaPlanejada> {
  const sistema: Registro = ehRegistro(sistemaBruto) ? sistemaBruto : {};
  const id = texto(sistema['id']);
  const fasesBrutas = lista(sistema['fases']);
  if (fasesBrutas.length === 0) return falha({ codigo: 'sistema_sem_fase', sistemaId: id });
  const ingredientes = nomes(sistema['ingredientes']);
  const fases: FaseDaDieta[] = [];
  for (const faseBruta of fasesBrutas) {
    const fase = lerFase(faseBruta, id, ingredientes);
    if (!fase.ok) return fase;
    fases.push(fase.valor);
  }
  return sucesso({
    id,
    nome: texto(sistema['nome']),
    descricao: texto(sistema['descricao']),
    ingredientes,
    fases,
    entradas: numero(sistema['entradas']),
    origemDasEntradas: texto(sistema['origemDasEntradas']),
    periodo: texto(sistema['periodo']),
    comprarAte: datasDeCompra(sistema['comprarAte']),
  });
}

export function validarDietaPlanejada(dieta: unknown): Resultado<DietaPlanejadaInformada, ErroDaDietaPlanejada> {
  const sistemasBrutos = ehRegistro(dieta) ? lista(dieta['sistemas']) : [];
  if (sistemasBrutos.length === 0) return falha({ codigo: 'dieta_sem_sistema' });
  const sistemas: SistemaDaDieta[] = [];
  for (const sistemaBruto of sistemasBrutos) {
    const sistema = lerSistema(sistemaBruto);
    if (!sistema.ok) return sistema;
    sistemas.push(sistema.valor);
  }
  return sucesso({ sistemas });
}

function arredondarToneladas(valor: number): number {
  return Math.round(valor * CASAS_DAS_TONELADAS) / CASAS_DAS_TONELADAS;
}

export function necessidadePorIngrediente(sistema: SistemaDaDieta): ReadonlyArray<NecessidadeDoIngrediente> {
  return sistema.ingredientes.map((ingrediente) => {
    const quilosPorCabeca = sistema.fases.reduce(
      (soma, fase) =>
        soma + (fase.dias * fase.kgPorCabecaDia * (fase.composicaoPct[ingrediente] ?? 0)) / TOTAL_DA_COMPOSICAO,
      0,
    );
    return {
      ingrediente,
      toneladas: arredondarToneladas((quilosPorCabeca * sistema.entradas) / QUILOS_POR_TONELADA),
    };
  });
}
