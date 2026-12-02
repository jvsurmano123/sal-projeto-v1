import {
  editarRascunho,
  falha,
  sucesso,
  preencherComUsoAtual as preencherVersaoComUsoAtual,
  type Resultado,
  type SuplementoEmUso,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { abrirPan, conteudoEmEdicao, type ErroAoAbrirOPan, type PedidoDoPan } from '../documentoDoPan.ts';
import type {
  LeitorDeNutricao,
  LeitorDoRebanhoAtual,
  PanGuardado,
  RascunhoDesatualizado,
  RepositorioDoPan,
} from '../portas.ts';

export type ErroDePreencherComUsoAtual =
  | ErroAoAbrirOPan
  | RascunhoDesatualizado
  | { readonly codigo: 'preencher_com_uso_atual_desligado' }
  | { readonly codigo: 'so_no_primeiro_pan_da_fazenda' };

export type DependenciasDePreencherComUsoAtual = {
  readonly pans: RepositorioDoPan;
  readonly rebanho: LeitorDoRebanhoAtual;
  readonly nutricao: LeitorDeNutricao;
  readonly preencherComUsoAtualLigado: boolean;
};

async function lerUsosAtuais(
  dependencias: Pick<DependenciasDePreencherComUsoAtual, 'rebanho' | 'nutricao'>,
  fazendaId: string,
): Promise<Resultado<ReadonlyArray<SuplementoEmUso>, FalhaDeConexao>> {
  const [emUso, suplementos] = await Promise.all([
    dependencias.rebanho.lerSuplementosEmUso(fazendaId),
    dependencias.nutricao.lerSuplementos(fazendaId),
  ]);
  if (!emUso.ok) return emUso;
  if (!suplementos.ok) return suplementos;
  return sucesso(
    emUso.valor.map(({ categoria, suplementoId }) => ({
      categoria,
      suplemento: suplementoId,
      consumoDeReferencia: suplementos.valor.find(({ id }) => id === suplementoId)?.consumoDeReferencia ?? null,
    })),
  );
}

export function criarPreencherComUsoAtual(dependencias: DependenciasDePreencherComUsoAtual) {
  return async function preencherComUsoAtual(
    pedido: PedidoDoPan,
  ): Promise<Resultado<PanGuardado, ErroDePreencherComUsoAtual>> {
    if (!dependencias.preencherComUsoAtualLigado) {
      return falha({ codigo: 'preencher_com_uso_atual_desligado' });
    }
    const documento = await abrirPan(dependencias.pans, pedido, { tipo: 'editar_pan' });
    if (!documento.ok) return documento;
    const anos = await dependencias.pans.lerAnosComPan(pedido.fazendaId);
    if (!anos.ok) return anos;
    if (documento.valor.versoes.length > 0 || anos.valor.some((ano) => ano !== pedido.ano)) {
      return falha({ codigo: 'so_no_primeiro_pan_da_fazenda' });
    }
    const usos = await lerUsosAtuais(dependencias, pedido.fazendaId);
    if (!usos.ok) return usos;
    const preenchido = preencherVersaoComUsoAtual(conteudoEmEdicao(documento.valor), usos.valor);
    return dependencias.pans.salvar(pedido.fazendaId, pedido.ano, {
      documento: editarRascunho(documento.valor, preenchido),
      revisaoEsperada: documento.valor.revisao,
    });
  };
}
