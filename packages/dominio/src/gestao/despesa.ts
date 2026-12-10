import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { estaEmBranco, type ContextoDoComando, type RecusaDoComando } from './registro.ts';

export const CATEGORIAS_DA_DESPESA = ['km', 'pedagio', 'hospedagem', 'alimentacao', 'outra'] as const;
export const SITUACOES_DA_DESPESA = ['lancada', 'enviada', 'aprovada', 'recusada', 'anulada'] as const;

export type CategoriaDaDespesa = (typeof CATEGORIAS_DA_DESPESA)[number];
export type SituacaoDaDespesa = (typeof SITUACOES_DA_DESPESA)[number];

export type DespesaParte = {
  readonly id: string | null;
  readonly clienteId: string;
  readonly valor: number;
  readonly repassar: boolean;
};

export type DespesaDoConsultor = {
  readonly id: string;
  readonly consultorId: string;
  readonly versao: number;
  readonly dia: string;
  readonly categoria: CategoriaDaDespesa;
  readonly km: number | null;
  readonly valor: number | null;
  readonly detalhe: string;
  readonly fotoRef: string | null;
  readonly visitaId: string | null;
  readonly situacao: SituacaoDaDespesa;
  readonly motivo: string | null;
  readonly repassar: boolean;
  readonly semComprovante: boolean;
  readonly motivoSemComprovante: string | null;
  readonly valorPorKm: number | null;
  readonly motivoDoAjuste: string | null;
  readonly enviadaEm: string | null;
  readonly decididaEm: string | null;
  readonly decididaPor: string | null;
  readonly partes: ReadonlyArray<DespesaParte>;
};

export type DadosDaDespesa = Pick<
  DespesaDoConsultor,
  'id' | 'dia' | 'categoria' | 'km' | 'valor' | 'detalhe' | 'fotoRef' | 'visitaId'
> & {
  readonly repassar?: boolean | undefined;
  readonly semComprovante?: boolean | undefined;
  readonly motivoSemComprovante?: string | null | undefined;
  readonly valorPorKm?: number | null | undefined;
  readonly motivoDoAjuste?: string | null | undefined;
  readonly valorPadraoPorKm?: number | null | undefined;
  readonly partes?: ReadonlyArray<DespesaParte> | undefined;
};

export type ComandoDaDespesa =
  | { readonly tipo: 'lancar'; readonly despesa: DadosDaDespesa }
  | { readonly tipo: 'corrigir'; readonly despesa: DadosDaDespesa }
  | { readonly tipo: 'anular'; readonly motivo: string };

export type ComandoDaDecisaoDaDespesa =
  { readonly tipo: 'aprovar' } | { readonly tipo: 'recusar'; readonly motivo: string };

export type RecusaDaDespesa =
  | RecusaDoComando
  | { readonly codigo: 'despesa_de_outra_pessoa' }
  | { readonly codigo: 'km_obrigatorio' }
  | { readonly codigo: 'valor_obrigatorio' }
  | { readonly codigo: 'despesa_no_futuro' }
  | { readonly codigo: 'comprovante_obrigatorio' }
  | { readonly codigo: 'motivo_sem_comprovante_obrigatorio' }
  | { readonly codigo: 'valor_por_km_obrigatorio' }
  | { readonly codigo: 'motivo_do_ajuste_obrigatorio' }
  | { readonly codigo: 'rateio_nao_fecha' }
  | { readonly codigo: 'rateio_com_parte_invalida' }
  | { readonly codigo: 'rateio_com_cliente_repetido' }
  | { readonly codigo: 'mes_enviado' };

type Decisao = Resultado<DespesaDoConsultor, RecusaDaDespesa>;

const TAMANHO_DO_DIA = 10;
const BASE_DECIMAL = 10;
const CASAS_DO_CENTAVO = 2;
const ESCALA_DO_CENTAVO = 100;
const TOLERANCIA_DA_SOMA = 0.005;

function centavos(valor: number): number {
  return Math.round(valor * BASE_DECIMAL ** CASAS_DO_CENTAVO) / BASE_DECIMAL ** CASAS_DO_CENTAVO;
}

function doKm(km: number, valorPorKm: number): number {
  return Math.round(km * valorPorKm * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO;
}

function mesmoValor(a: number, b: number): boolean {
  return Math.abs(a - b) < TOLERANCIA_DA_SOMA;
}

function recusaDoComprovante(campos: DadosDaDespesa): RecusaDaDespesa | null {
  if (campos.categoria === 'km') return null;
  if (campos.fotoRef !== null) return null;
  if (campos.semComprovante !== true) return { codigo: 'comprovante_obrigatorio' };
  return estaEmBranco(campos.motivoSemComprovante ?? '') ? { codigo: 'motivo_sem_comprovante_obrigatorio' } : null;
}

function recusaDoAjusteDoKm(campos: DadosDaDespesa): RecusaDaDespesa | null {
  const padrao = campos.valorPadraoPorKm ?? null;
  if (padrao === null || campos.valorPorKm === null || campos.valorPorKm === undefined) return null;
  return !mesmoValor(campos.valorPorKm, padrao) && estaEmBranco(campos.motivoDoAjuste ?? '')
    ? { codigo: 'motivo_do_ajuste_obrigatorio' }
    : null;
}

function recusaDoKm(campos: DadosDaDespesa): RecusaDaDespesa | null {
  if (campos.km === null || campos.km <= 0) return { codigo: 'km_obrigatorio' };
  if (campos.valorPorKm === null || campos.valorPorKm === undefined || campos.valorPorKm <= 0) {
    return { codigo: 'valor_por_km_obrigatorio' };
  }
  return recusaDoAjusteDoKm(campos);
}

function recusaDoRateio(partes: ReadonlyArray<DespesaParte>, valor: number | null): RecusaDaDespesa | null {
  if (partes.length === 0) return null;
  if (valor === null) return { codigo: 'rateio_nao_fecha' };
  if (partes.some((parte) => parte.valor <= 0 || (parte.repassar && estaEmBranco(parte.clienteId)))) {
    return { codigo: 'rateio_com_parte_invalida' };
  }
  if (new Set(partes.map((parte) => parte.clienteId)).size !== partes.length) {
    return { codigo: 'rateio_com_cliente_repetido' };
  }
  const soma = centavos(partes.reduce((total, parte) => total + parte.valor, 0));
  return mesmoValor(soma, valor) ? null : { codigo: 'rateio_nao_fecha' };
}

function recusaDosCampos(campos: DadosDaDespesa, hoje: string): RecusaDaDespesa | null {
  if (campos.dia > hoje) return { codigo: 'despesa_no_futuro' };
  if (campos.categoria === 'km') {
    const km = recusaDoKm(campos);
    if (km !== null) return km;
  } else if (campos.valor === null || campos.valor <= 0) {
    return { codigo: 'valor_obrigatorio' };
  }
  return recusaDoComprovante(campos) ?? recusaDoRateio(campos.partes ?? [], campos.valor);
}

function valorDaDespesa(campos: DadosDaDespesa): number | null {
  if (campos.categoria !== 'km') return campos.valor;
  if (campos.km === null || campos.valorPorKm === null || campos.valorPorKm === undefined) return campos.valor;
  return doKm(campos.km, campos.valorPorKm);
}

function kmDaLinha(campos: DadosDaDespesa): number | null {
  return campos.categoria === 'km' ? campos.km : null;
}

function motivoDoAjusteDaLinha(campos: DadosDaDespesa): string | null {
  return campos.categoria === 'km' ? campos.motivoDoAjuste?.trim() || null : null;
}

function despesaNormalizada(campos: DadosDaDespesa, autorId: string): DespesaDoConsultor {
  const valorPorKm = campos.categoria === 'km' ? (campos.valorPorKm ?? null) : null;
  return {
    id: campos.id,
    consultorId: autorId,
    versao: 1,
    dia: campos.dia,
    categoria: campos.categoria,
    km: kmDaLinha(campos),
    valor: valorDaDespesa(campos),
    detalhe: campos.detalhe.trim(),
    fotoRef: campos.fotoRef,
    visitaId: campos.visitaId,
    situacao: 'lancada',
    motivo: null,
    repassar: campos.repassar ?? true,
    semComprovante: campos.semComprovante ?? false,
    motivoSemComprovante: campos.motivoSemComprovante?.trim() || null,
    valorPorKm,
    motivoDoAjuste: motivoDoAjusteDaLinha(campos),
    enviadaEm: null,
    decididaEm: null,
    decididaPor: null,
    partes: campos.partes ?? [],
  };
}

export function decidirDespesa(
  atual: DespesaDoConsultor | null,
  comando: ComandoDaDespesa,
  { autor, agora }: ContextoDoComando,
): Decisao {
  if (autor.equipeMaxima.length === 0) return falha({ codigo: 'acao_fora_do_perfil' });
  const hoje = agora.slice(0, TAMANHO_DO_DIA);
  if (comando.tipo === 'lancar') {
    const proposta = despesaNormalizada(comando.despesa, autor.id);
    const recusa = recusaDosCampos(comando.despesa, hoje);
    return recusa === null ? sucesso(proposta) : falha(recusa);
  }
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  if (atual.consultorId !== autor.id) return falha({ codigo: 'despesa_de_outra_pessoa' });
  if (atual.situacao !== 'lancada') return falha({ codigo: 'situacao_nao_permite' });
  return mudarLancada(atual, comando, hoje);
}

function mudarLancada(
  atual: DespesaDoConsultor,
  comando: Exclude<ComandoDaDespesa, { tipo: 'lancar' }>,
  hoje: string,
): Decisao {
  const versao = atual.versao + 1;
  if (comando.tipo === 'anular') {
    return estaEmBranco(comando.motivo)
      ? falha({ codigo: 'motivo_obrigatorio' })
      : sucesso({ ...atual, versao, situacao: 'anulada', motivo: comando.motivo.trim() });
  }
  const proposta = { ...despesaNormalizada(comando.despesa, atual.consultorId), versao, id: atual.id };
  const recusa = recusaDosCampos(comando.despesa, hoje);
  return recusa === null ? sucesso(proposta) : falha(recusa);
}

export function decidirSobreDespesaEnviada(
  atual: DespesaDoConsultor | null,
  comando: ComandoDaDecisaoDaDespesa,
  { autor, agora }: ContextoDoComando,
): Decisao {
  if (!autor.equipeMaxima.includes('gestor')) return falha({ codigo: 'acao_fora_do_perfil' });
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  if (atual.situacao !== 'enviada') return falha({ codigo: 'situacao_nao_permite' });
  if (comando.tipo === 'recusar' && estaEmBranco(comando.motivo)) return falha({ codigo: 'motivo_obrigatorio' });
  const recusada = comando.tipo === 'recusar';
  return sucesso({
    ...atual,
    versao: atual.versao + 1,
    situacao: recusada ? 'recusada' : 'aprovada',
    motivo: recusada ? comando.motivo.trim() : null,
    decididaEm: agora,
    decididaPor: autor.id,
  });
}

export function valorDeUmaDespesa(despesa: DespesaDoConsultor): number {
  return despesa.valor ?? 0;
}

export function totaisDasDespesas(despesas: ReadonlyArray<DespesaDoConsultor>) {
  const validas = despesas.filter((despesa) => despesa.situacao !== 'anulada' && despesa.situacao !== 'recusada');
  const repassado = validas
    .flatMap((despesa) =>
      despesa.partes.length === 0
        ? despesa.repassar
          ? [{ valor: valorDeUmaDespesa(despesa) }]
          : []
        : despesa.partes.filter((parte) => parte.repassar),
    )
    .reduce((soma, item) => soma + item.valor, 0);
  const total = validas.reduce((soma, despesa) => soma + valorDeUmaDespesa(despesa), 0);
  return {
    km: validas.reduce((soma, despesa) => soma + (despesa.km ?? 0), 0),
    valor: total,
    semComprovante: validas.filter((despesa) => despesa.categoria !== 'km' && despesa.fotoRef === null).length,
    repassado: Math.round(repassado * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO,
    absorvido: Math.round((total - repassado) * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO,
    aprovado: validas
      .filter((despesa) => despesa.situacao === 'aprovada')
      .reduce((soma, despesa) => soma + valorDeUmaDespesa(despesa), 0),
  };
}

export function partesEmIgualdade(valor: number, clientes: ReadonlyArray<string>): ReadonlyArray<DespesaParte> {
  if (clientes.length === 0) return [];
  const base = Math.floor((valor / clientes.length) * ESCALA_DO_CENTAVO) / ESCALA_DO_CENTAVO;
  return clientes.map((clienteId, indice) => ({
    id: null,
    clienteId,
    valor: indice === clientes.length - 1 ? centavos(valor - base * (clientes.length - 1)) : base,
    repassar: true,
  }));
}
