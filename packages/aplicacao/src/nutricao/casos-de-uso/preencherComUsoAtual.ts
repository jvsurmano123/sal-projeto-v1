import {
  editarRascunho,
  falha,
  preencherComUsoAtual as preencherVersaoComUsoAtual,
  type Resultado,
} from '@central/dominio';
import { abrirPan, conteudoEmEdicao, type ErroAoAbrirOPan, type PedidoDoPan } from '../documentoDoPan.ts';
import type {
  LeitorDeNutricao,
  LeitorDoRebanhoAtual,
  PanGuardado,
  RascunhoDesatualizado,
  RepositorioDoPan,
} from '../portas.ts';
import { suplementosEmUso } from '../usoAtual.ts';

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
    const [lotes, suplementos] = await Promise.all([
      dependencias.rebanho.lerLotesAtivos(pedido.fazendaId),
      dependencias.nutricao.lerSuplementos(pedido.fazendaId),
    ]);
    if (!lotes.ok) return lotes;
    if (!suplementos.ok) return suplementos;
    const usos = suplementosEmUso(lotes.valor, suplementos.valor);
    const preenchido = preencherVersaoComUsoAtual(conteudoEmEdicao(documento.valor), usos);
    return dependencias.pans.salvar(pedido.fazendaId, pedido.ano, {
      documento: editarRascunho(documento.valor, preenchido),
      revisaoEsperada: documento.valor.revisao,
    });
  };
}
