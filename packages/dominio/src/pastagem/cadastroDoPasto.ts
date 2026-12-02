import type { Cabecas } from '../compartilhado/cabecas.ts';
import { criarHectares, type Hectares } from '../compartilhado/hectares.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type CadastroDoPastoInformado = {
  readonly nome: string;
  readonly retiroId: string;
  readonly areaFormada: number;
};

export type CadastroDoPasto = {
  readonly nome: string;
  readonly retiroId: string;
  readonly areaFormada: Hectares;
};

export type PastoJaCadastrado = { readonly pastoId: string; readonly nome: string };

export type ContextoDoCadastroDoPasto = {
  readonly pastoId: string;
  readonly retiros: ReadonlyArray<string>;
  readonly pastosDaFazenda: ReadonlyArray<PastoJaCadastrado>;
};

export type ErroDoCadastroDoPasto =
  | { readonly codigo: 'nome_do_pasto_vazio' }
  | { readonly codigo: 'nome_do_pasto_repetido'; readonly nome: string }
  | { readonly codigo: 'retiro_desconhecido'; readonly retiroId: string }
  | { readonly codigo: 'area_formada_invalida'; readonly informado: number };

function mesmoNome(primeiro: string, segundo: string): boolean {
  return primeiro.localeCompare(segundo, 'pt-BR', { sensitivity: 'base' }) === 0;
}

export function criarCadastroDoPasto(
  informado: CadastroDoPastoInformado,
  contexto: ContextoDoCadastroDoPasto,
): Resultado<CadastroDoPasto, ErroDoCadastroDoPasto> {
  const nome = informado.nome.trim();
  if (nome === '') {
    return falha({ codigo: 'nome_do_pasto_vazio' });
  }
  const repetido = contexto.pastosDaFazenda.some(
    (pasto) => pasto.pastoId !== contexto.pastoId && mesmoNome(pasto.nome, nome),
  );
  if (repetido) {
    return falha({ codigo: 'nome_do_pasto_repetido', nome });
  }
  if (!contexto.retiros.includes(informado.retiroId)) {
    return falha({ codigo: 'retiro_desconhecido', retiroId: informado.retiroId });
  }
  const areaFormada = criarHectares(informado.areaFormada);
  if (!areaFormada.ok) {
    return falha({ codigo: 'area_formada_invalida', informado: informado.areaFormada });
  }
  return sucesso({ nome, retiroId: informado.retiroId, areaFormada: areaFormada.valor });
}

export type PastoParaInativar = {
  readonly pastoId: string;
  readonly nome: string;
  readonly cabecas: Cabecas;
};

export type ErroDaInativacaoDosPastos =
  | { readonly codigo: 'nenhum_pasto_selecionado' }
  | { readonly codigo: 'pasto_com_animais'; readonly pastos: ReadonlyArray<PastoParaInativar> };

export function conferirInativacaoDosPastos(
  pastos: ReadonlyArray<PastoParaInativar>,
): Resultado<ReadonlyArray<string>, ErroDaInativacaoDosPastos> {
  if (pastos.length === 0) {
    return falha({ codigo: 'nenhum_pasto_selecionado' });
  }
  const comAnimais = pastos.filter((pasto) => pasto.cabecas > 0);
  if (comAnimais.length > 0) {
    return falha({ codigo: 'pasto_com_animais', pastos: comAnimais });
  }
  return sucesso(pastos.map((pasto) => pasto.pastoId));
}
