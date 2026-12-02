import {
  celulaComSuplemento,
  criarMesDoAno,
  editarCelulaDoPan as editarCelulaNaVersao,
  editarRascunho,
  falha,
  sucesso,
  type CategoriaAnimal,
  type CelulaDoPan,
  type ErroDaEscolhaDoSuplemento,
  type ErroDeMesDoAno,
  type Resultado,
} from '@central/dominio';
import {
  abrirPan,
  conteudoEmEdicao,
  type ErroAoAbrirOPan,
  type PedidoDoPan,
  type RevisaoLidaPeloNavegador,
} from '../documentoDoPan.ts';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { LeitorDeNutricao, PanGuardado, RascunhoDesatualizado, RepositorioDoPan } from '../portas.ts';

export type CelulaInformada =
  | { readonly tipo: 'suplemento'; readonly suplementoId: string; readonly consumo?: number }
  | { readonly tipo: 'sem_suplementacao' }
  | { readonly tipo: 'vazia' };

export type ComandoDeEditarCelulaDoPan = PedidoDoPan &
  RevisaoLidaPeloNavegador & {
    readonly categoria: CategoriaAnimal;
    readonly mes: number;
    readonly celula: CelulaInformada;
  };

export type ErroDeEditarCelulaDoPan =
  | ErroAoAbrirOPan
  | RascunhoDesatualizado
  | ErroDeMesDoAno
  | ErroDaEscolhaDoSuplemento
  | { readonly codigo: 'suplemento_nao_encontrado'; readonly suplemento: string };

export type DependenciasDeEditarCelulaDoPan = {
  readonly pans: RepositorioDoPan;
  readonly nutricao: LeitorDeNutricao;
};

async function celulaDoPan(
  nutricao: LeitorDeNutricao,
  fazendaId: string,
  informada: CelulaInformada,
): Promise<Resultado<CelulaDoPan, ErroDeEditarCelulaDoPan | FalhaDeConexao>> {
  if (informada.tipo !== 'suplemento') {
    return sucesso(informada);
  }
  const suplementos = await nutricao.lerSuplementos(fazendaId);
  if (!suplementos.ok) return suplementos;
  const suplemento = suplementos.valor.find(({ id }) => id === informada.suplementoId);
  if (suplemento === undefined) {
    return falha({ codigo: 'suplemento_nao_encontrado', suplemento: informada.suplementoId });
  }
  return celulaComSuplemento({
    suplemento: suplemento.id,
    consumoDeReferencia: suplemento.consumoDeReferencia,
    ...(informada.consumo === undefined ? {} : { consumoInformado: informada.consumo }),
  });
}

export function criarEditarCelulaDoPan(dependencias: DependenciasDeEditarCelulaDoPan) {
  return async function editarCelulaDoPan(
    comando: ComandoDeEditarCelulaDoPan,
  ): Promise<Resultado<PanGuardado, ErroDeEditarCelulaDoPan>> {
    const documento = await abrirPan(dependencias.pans, comando, { tipo: 'editar_pan' });
    if (!documento.ok) return documento;
    const mes = criarMesDoAno(comando.mes);
    if (!mes.ok) return mes;
    const celula = await celulaDoPan(dependencias.nutricao, comando.fazendaId, comando.celula);
    if (!celula.ok) return celula;
    const conteudo = conteudoEmEdicao(documento.valor);
    const editado = editarCelulaNaVersao(conteudo, {
      categoria: comando.categoria,
      mes: mes.valor,
      celula: celula.valor,
    });
    return dependencias.pans.salvar(comando.fazendaId, comando.ano, {
      documento: editarRascunho(documento.valor, editado),
      revisaoEsperada: comando.revisao,
    });
  };
}
