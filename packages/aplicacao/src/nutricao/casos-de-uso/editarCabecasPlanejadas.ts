import {
  criarCabecas,
  criarMesDoAno,
  editarCabecasPlanejadas as editarCabecasNaVersao,
  editarRascunho,
  type CategoriaAnimal,
  type DocumentoDoPan,
  type ErroDeCabecas,
  type ErroDeMesDoAno,
  type Resultado,
} from '@central/dominio';
import { abrirPan, conteudoEmEdicao, type ErroAoAbrirOPan, type PedidoDoPan } from '../documentoDoPan.ts';
import type { RepositorioDoPan } from '../portas.ts';

export type ComandoDeEditarCabecasPlanejadas = PedidoDoPan & {
  readonly categoria: CategoriaAnimal;
  readonly mes: number;
  readonly cabecas: number;
};

export type ErroDeEditarCabecasPlanejadas = ErroAoAbrirOPan | ErroDeMesDoAno | ErroDeCabecas;

export type DependenciasDeEditarCabecasPlanejadas = { readonly pans: RepositorioDoPan };

export function criarEditarCabecasPlanejadas(dependencias: DependenciasDeEditarCabecasPlanejadas) {
  return async function editarCabecasPlanejadas(
    comando: ComandoDeEditarCabecasPlanejadas,
  ): Promise<Resultado<DocumentoDoPan, ErroDeEditarCabecasPlanejadas>> {
    const documento = await abrirPan(dependencias.pans, comando, { tipo: 'editar_pan' });
    if (!documento.ok) return documento;
    const mes = criarMesDoAno(comando.mes);
    if (!mes.ok) return mes;
    const cabecas = criarCabecas(comando.cabecas);
    if (!cabecas.ok) return cabecas;
    const conteudo = conteudoEmEdicao(documento.valor);
    const editado = editarCabecasNaVersao(conteudo, {
      categoria: comando.categoria,
      mes: mes.valor,
      cabecas: cabecas.valor,
    });
    return dependencias.pans.salvar(comando.fazendaId, comando.ano, editarRascunho(documento.valor, editado));
  };
}
