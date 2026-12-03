import {
  congelarSuplementos,
  editarRascunho,
  falha,
  paraDiaDaFazenda,
  publicarPan as publicarPanNoDominio,
  suplementosDasCelulas,
  type ErroDePublicacao,
  type ErroDePublicacaoDoPan,
  type Fuso,
  type Resultado,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import { abrirPan, type ErroAoAbrirOPan, type PedidoDoPan } from '../documentoDoPan.ts';
import type {
  LeitorDeNutricao,
  LeitorDePadroesVigentes,
  PanGuardado,
  RascunhoDesatualizado,
  RepositorioDoPan,
} from '../portas.ts';
import { lerSuplementosDaVersao, type FormulaInvalida } from '../suplementosDaVersao.ts';

export type ComandoDePublicarPan = PedidoDoPan & { readonly fusoDaFazenda: Fuso };

export type ErroDePublicarPan =
  ErroAoAbrirOPan | RascunhoDesatualizado | FormulaInvalida | ErroDePublicacao<ErroDePublicacaoDoPan>;

export type DependenciasDePublicarPan = {
  readonly pans: RepositorioDoPan;
  readonly nutricao: LeitorDeNutricao;
  readonly padroes: LeitorDePadroesVigentes;
  readonly relogio: Relogio;
};

export function criarPublicarPan(dependencias: DependenciasDePublicarPan) {
  return async function publicarPan(comando: ComandoDePublicarPan): Promise<Resultado<PanGuardado, ErroDePublicarPan>> {
    const { fazendaId, ano } = comando;
    const aberto = await abrirPan(dependencias.pans, comando, { tipo: 'publicar_pan' });
    if (!aberto.ok) return aberto;
    const documento = aberto.valor;
    if (documento.rascunho === null) return falha({ codigo: 'sem_rascunho' });
    const rascunho = documento.rascunho.conteudo;
    const suplementos = await lerSuplementosDaVersao(dependencias.nutricao, fazendaId, suplementosDasCelulas(rascunho));
    if (!suplementos.ok) return suplementos;
    const categorias = await dependencias.padroes.lerVersaoVigente('categorias');
    if (!categorias.ok) return categorias;
    const publicado = publicarPanNoDominio(
      editarRascunho(documento, congelarSuplementos(rascunho, suplementos.valor)),
      {
        dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fusoDaFazenda),
        padroes: [{ tipo: 'categorias', numero: categorias.valor }],
      },
    );
    if (!publicado.ok) return publicado;
    return dependencias.pans.salvar(fazendaId, ano, { documento: publicado.valor, revisaoEsperada: documento.revisao });
  };
}
