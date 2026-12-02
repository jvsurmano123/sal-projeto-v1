import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  publicarRascunho,
  versaoVigente,
  type DocumentoVersionado,
  type ErroDePublicacao,
  type VersaoDePadraoUsada,
} from '../documento-versionado/documentoVersionado.ts';
import {
  criarParametrosDeManejo,
  type ErroDeParametrosDeManejo,
  type ParametrosDeManejo,
  type ParametrosDeManejoInformados,
} from '../pastagem/parametrosDeManejo.ts';
import {
  validarCurvaDeGanho,
  type CurvaDeGanho,
  type CurvaDeGanhoInformada,
  type ErroDeCurvaDeGanho,
} from '../planejamento/curvaDeGanho.ts';
import {
  criarTamanhoMaximoDeLote,
  type ClasseDeTamanhoDeLote,
  type ErroDeTamanhoMaximoDeLote,
  type TamanhoMaximoDeLote,
} from '../rebanho/tamanhoMaximoDeLote.ts';

export const VERSAO_REGRA_DO_PADRAO_DE_MANEJO = 1;

export type CurvaDeGanhoDoGrupoInformada = { readonly grupo: string; readonly curva: CurvaDeGanhoInformada };

export type CurvaDeGanhoDoGrupo = { readonly grupo: string; readonly curva: CurvaDeGanho };

export type PadraoDeManejoInformado = {
  readonly parametros: ParametrosDeManejoInformados;
  readonly tamanhoMaximoDeLote: Readonly<Record<ClasseDeTamanhoDeLote, number>>;
  readonly curvasDeGanho: ReadonlyArray<CurvaDeGanhoDoGrupoInformada>;
};

export type PadraoDeManejo = {
  readonly parametros: ParametrosDeManejo;
  readonly tamanhoMaximoDeLote: TamanhoMaximoDeLote;
  readonly curvasDeGanho: ReadonlyArray<CurvaDeGanhoDoGrupo>;
};

export type DocumentoDoPadraoDeManejo = DocumentoVersionado<PadraoDeManejoInformado>;

export type PadraoDeManejoVigente = { readonly padrao: PadraoDeManejo; readonly versao: VersaoDePadraoUsada };

export type ErroDoPadraoDeManejo =
  | ErroDeParametrosDeManejo
  | ErroDeTamanhoMaximoDeLote
  | { readonly codigo: 'curva_de_ganho_invalida'; readonly grupo: string; readonly motivo: ErroDeCurvaDeGanho }
  | { readonly codigo: 'grupo_da_curva_sem_nome' }
  | { readonly codigo: 'grupo_da_curva_repetido'; readonly grupo: string };

function validarCurvasDeGanho(
  curvas: ReadonlyArray<CurvaDeGanhoDoGrupoInformada>,
): Resultado<ReadonlyArray<CurvaDeGanhoDoGrupo>, ErroDoPadraoDeManejo> {
  const validadas: CurvaDeGanhoDoGrupo[] = [];
  for (const { grupo, curva } of curvas) {
    if (grupo.trim() === '') return falha({ codigo: 'grupo_da_curva_sem_nome' });
    if (validadas.some((validada) => validada.grupo === grupo)) {
      return falha({ codigo: 'grupo_da_curva_repetido', grupo });
    }
    const validada = validarCurvaDeGanho(curva);
    if (!validada.ok) return falha({ codigo: 'curva_de_ganho_invalida', grupo, motivo: validada.erro });
    validadas.push({ grupo, curva: validada.valor });
  }
  return sucesso(validadas);
}

export function validarPadraoDeManejo(
  informado: PadraoDeManejoInformado,
): Resultado<PadraoDeManejo, ErroDoPadraoDeManejo> {
  const parametros = criarParametrosDeManejo(informado.parametros);
  if (!parametros.ok) return parametros;
  const tamanhoMaximoDeLote = criarTamanhoMaximoDeLote(informado.tamanhoMaximoDeLote);
  if (!tamanhoMaximoDeLote.ok) return tamanhoMaximoDeLote;
  const curvasDeGanho = validarCurvasDeGanho(informado.curvasDeGanho);
  if (!curvasDeGanho.ok) return curvasDeGanho;
  return sucesso({
    parametros: parametros.valor,
    tamanhoMaximoDeLote: tamanhoMaximoDeLote.valor,
    curvasDeGanho: curvasDeGanho.valor,
  });
}

export function publicarPadraoDeManejo(
  documento: DocumentoDoPadraoDeManejo,
  dia: DiaDaFazenda,
): Resultado<DocumentoDoPadraoDeManejo, ErroDePublicacao<ErroDoPadraoDeManejo>> {
  return publicarRascunho(documento, {
    dia,
    versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
    validar: validarPadraoDeManejo,
  });
}

export function padraoDeManejoVigente(documento: DocumentoDoPadraoDeManejo): PadraoDeManejoVigente | undefined {
  const vigente = versaoVigente(documento);
  if (vigente === undefined) return undefined;
  const padrao = validarPadraoDeManejo(vigente.conteudo);
  if (!padrao.ok) {
    throw new ErroInterno(`versão ${String(vigente.numero)} do padrão de manejo inválida: ${padrao.erro.codigo}`);
  }
  return { padrao: padrao.valor, versao: { tipo: 'parametros_manejo', numero: vigente.numero } };
}
