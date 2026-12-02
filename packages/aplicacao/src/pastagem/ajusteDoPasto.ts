import {
  areaEfetiva,
  autorizar,
  capacidadeDeSuporteDoPasto,
  criarFracao,
  falha,
  parametrosEfetivosDoPasto,
  sucesso,
  type AjusteLocalDoPasto,
  type ErroDeAreaEfetiva,
  type ErroDeCapacidadeDeSuporte,
  type ErroDeFracao,
  type ErroDoPasto,
  type Fracao,
  type Hectares,
  type PadraoDoPasto,
  type ParametrosDoPasto,
  type RecusaNaFazenda,
  type Resultado,
  type SuporteDoPasto,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { LeitorDoPadraoDoPasto, PastoDoCadastro, RepositorioDeCadastroDoNucleo } from './portasDoCadastro.ts';

export type ComandoDeAjustarParametrosDoPasto = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly forrageiraId: string;
  readonly fracaoDaAreaEfetiva: number;
  readonly justificativa: string;
  readonly valores: AjusteLocalDoPasto['valores'];
};

export type PastoNaoEncontrado = {
  readonly codigo: 'pasto_nao_encontrado';
  readonly fazendaId: string;
  readonly pastoId: string;
};

export type ForrageiraNaoEncontrada = { readonly codigo: 'forrageira_nao_encontrada'; readonly forrageiraId: string };

export type ErroDoAjusteDoPasto =
  | RecusaNaFazenda
  | FalhaDeConexao
  | PastoNaoEncontrado
  | ForrageiraNaoEncontrada
  | ErroDeFracao
  | ErroDeAreaEfetiva
  | ErroDoPasto
  | ErroDeCapacidadeDeSuporte;

export type AjusteDoPastoConferido = {
  readonly parametros: ParametrosDoPasto;
  readonly areaEfetiva: Hectares;
  readonly suporte: SuporteDoPasto;
};

export type ConferenciaDoAjuste = AjusteDoPastoConferido & {
  readonly fracaoDaAreaEfetiva: Fracao;
  readonly ajuste: AjusteLocalDoPasto | null;
};

export type DependenciasDaConferencia = {
  readonly cadastro: Pick<RepositorioDeCadastroDoNucleo, 'lerPasto'>;
  readonly padroes: LeitorDoPadraoDoPasto;
};

function ajusteInformado({ justificativa, valores }: ComandoDeAjustarParametrosDoPasto): AjusteLocalDoPasto | null {
  return Object.keys(valores).length === 0 ? null : { justificativa, valores };
}

type PastoComPadrao = { readonly pasto: PastoDoCadastro; readonly padrao: PadraoDoPasto };

async function lerPastoComPadrao(
  { cadastro, padroes }: DependenciasDaConferencia,
  { usuario, fazendaId, pastoId, forrageiraId, justificativa }: ComandoDeAjustarParametrosDoPasto,
): Promise<Resultado<PastoComPadrao, ErroDoAjusteDoPasto>> {
  const autorizado = autorizar(usuario, { tipo: 'ajustar_parametros_do_pasto', justificativa }, { id: fazendaId });
  if (!autorizado.ok) return autorizado;
  const pasto = await cadastro.lerPasto(fazendaId, pastoId);
  if (!pasto.ok) return pasto;
  if (pasto.valor === null) return falha({ codigo: 'pasto_nao_encontrado', fazendaId, pastoId });
  const padrao = await padroes.lerPadraoDoPasto(fazendaId, forrageiraId);
  if (!padrao.ok) return padrao;
  if (padrao.valor === null) return falha({ codigo: 'forrageira_nao_encontrada', forrageiraId });
  return sucesso({ pasto: pasto.valor, padrao: padrao.valor });
}

function conferirNoDominio(
  { pasto, padrao }: PastoComPadrao,
  comando: ComandoDeAjustarParametrosDoPasto,
): Resultado<ConferenciaDoAjuste, ErroDoAjusteDoPasto> {
  const fracaoDaAreaEfetiva = criarFracao(comando.fracaoDaAreaEfetiva);
  if (!fracaoDaAreaEfetiva.ok) return fracaoDaAreaEfetiva;
  const area = areaEfetiva(pasto.areaFormada, fracaoDaAreaEfetiva.valor);
  if (!area.ok) return area;
  const ajuste = ajusteInformado(comando);
  const parametros = parametrosEfetivosDoPasto(padrao, ajuste ?? undefined);
  if (!parametros.ok) return parametros;
  const suporte = capacidadeDeSuporteDoPasto({
    parametros: parametros.valor,
    fracaoDeProducaoEfetiva: pasto.fracaoDeProducaoEfetiva,
  });
  if (!suporte.ok) return suporte;
  return sucesso({
    parametros: parametros.valor,
    areaEfetiva: area.valor,
    suporte: suporte.valor,
    fracaoDaAreaEfetiva: fracaoDaAreaEfetiva.valor,
    ajuste,
  });
}

export async function conferirAjuste(
  dependencias: DependenciasDaConferencia,
  comando: ComandoDeAjustarParametrosDoPasto,
): Promise<Resultado<ConferenciaDoAjuste, ErroDoAjusteDoPasto>> {
  const lido = await lerPastoComPadrao(dependencias, comando);
  return lido.ok ? conferirNoDominio(lido.valor, comando) : lido;
}

export function paraATela({ parametros, areaEfetiva: area, suporte }: ConferenciaDoAjuste): AjusteDoPastoConferido {
  return { parametros, areaEfetiva: area, suporte };
}
