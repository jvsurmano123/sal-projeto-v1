import {
  autorizar,
  criarDocumentoVersionado,
  falha,
  rascunhoEmBrancoDoPan,
  type ErroDoAnoDoPan,
  type RecusaNaFazenda,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { PedidoDoPan } from '../documentoDoPan.ts';
import {
  REVISAO_DE_PAN_NOVO,
  type LeitorDoRebanhoAtual,
  type RascunhoDesatualizado,
  type PanGuardado,
  type RepositorioDoPan,
} from '../portas.ts';

export type ErroDeCriarRascunhoDoPan =
  | RecusaNaFazenda
  | FalhaDeConexao
  | RascunhoDesatualizado
  | ErroDoAnoDoPan
  | { readonly codigo: 'pan_ja_existe'; readonly fazendaId: string; readonly ano: number };

export type DependenciasDeCriarRascunhoDoPan = {
  readonly pans: RepositorioDoPan;
  readonly rebanho: Pick<LeitorDoRebanhoAtual, 'lerCabecasPorCategoria'>;
};

export function criarCriarRascunhoDoPan(dependencias: DependenciasDeCriarRascunhoDoPan) {
  return async function criarRascunhoDoPan(
    pedido: PedidoDoPan,
  ): Promise<Resultado<PanGuardado, ErroDeCriarRascunhoDoPan>> {
    const { usuario, fazendaId, ano } = pedido;
    const autorizado = autorizar(usuario, { tipo: 'editar_pan' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const existente = await dependencias.pans.ler(fazendaId, ano);
    if (!existente.ok) return existente;
    if (existente.valor !== null) return falha({ codigo: 'pan_ja_existe', fazendaId, ano });
    const rebanho = await dependencias.rebanho.lerCabecasPorCategoria(fazendaId);
    if (!rebanho.ok) return rebanho;
    const conteudo = rascunhoEmBrancoDoPan(ano, rebanho.valor);
    if (!conteudo.ok) return conteudo;
    return dependencias.pans.salvar(fazendaId, ano, {
      documento: criarDocumentoVersionado(conteudo.valor),
      revisaoEsperada: REVISAO_DE_PAN_NOVO,
    });
  };
}
