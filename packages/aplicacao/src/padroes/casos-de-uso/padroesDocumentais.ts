import {
  autorizar,
  editarPadraoDocumental,
  falha,
  paraDiaDaFazenda,
  publicarPadraoDocumental,
  type ConteudoDoPadraoDocumental,
  type DocumentoDoPadraoDocumental,
  type ErroDePublicacao,
  type ErroDoPadraoDocumental,
  type Fuso,
  type RecusaNosPadroesMaxima,
  type Resultado,
  type TipoDePadraoDocumental,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Leitura, Relogio } from '../../compartilhado/portas.ts';

export type RepositorioDosPadroesDocumentais = {
  readonly ler: (tipo: TipoDePadraoDocumental) => Leitura<DocumentoDoPadraoDocumental | null>;
  readonly salvar: (
    tipo: TipoDePadraoDocumental,
    documento: DocumentoDoPadraoDocumental,
  ) => Leitura<DocumentoDoPadraoDocumental>;
};

export type ComandoDeSalvarRascunhoDoPadrao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly conteudo: ConteudoDoPadraoDocumental;
};

export type ComandoDePublicarPadraoDocumental = {
  readonly usuario: UsuarioParaAutorizar;
  readonly tipo: TipoDePadraoDocumental;
  readonly fuso: Fuso;
};

export type ErroDeSalvarRascunhoDoPadrao = RecusaNosPadroesMaxima | FalhaDeConexao;

export type ErroDePublicarPadraoDocumental =
  RecusaNosPadroesMaxima | FalhaDeConexao | ErroDePublicacao<ErroDoPadraoDocumental>;

type Dependencias = { readonly padroes: RepositorioDosPadroesDocumentais };

export function criarSalvarRascunhoDoPadrao({ padroes }: Dependencias) {
  return async function salvarRascunhoDoPadrao(
    comando: ComandoDeSalvarRascunhoDoPadrao,
  ): Promise<Resultado<DocumentoDoPadraoDocumental, ErroDeSalvarRascunhoDoPadrao>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'editar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    const { tipo } = comando.conteudo;
    const lido = await padroes.ler(tipo);
    if (!lido.ok) return lido;
    return padroes.salvar(tipo, editarPadraoDocumental(lido.valor, comando.conteudo));
  };
}

export type ConferenciaAntesDePublicar = (conteudo: ConteudoDoPadraoDocumental) => ErroDoPadraoDocumental | null;

export function criarPublicarPadraoDocumental({
  padroes,
  relogio,
  conferir,
}: Dependencias & { readonly relogio: Relogio; readonly conferir: ConferenciaAntesDePublicar }) {
  return async function publicarPadraoDoTipo(
    comando: ComandoDePublicarPadraoDocumental,
  ): Promise<Resultado<DocumentoDoPadraoDocumental, ErroDePublicarPadraoDocumental>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'publicar_padroes_maxima' });
    if (!autorizado.ok) return autorizado;
    const lido = await padroes.ler(comando.tipo);
    if (!lido.ok) return lido;
    if (lido.valor === null) return falha({ codigo: 'sem_rascunho' });
    const conferido = lido.valor.rascunho === null ? null : conferir(lido.valor.rascunho.conteudo);
    if (conferido !== null) return falha({ codigo: 'conteudo_invalido', motivo: conferido });
    const publicado = publicarPadraoDocumental(lido.valor, paraDiaDaFazenda(relogio.agora(), comando.fuso));
    if (!publicado.ok) return publicado;
    return padroes.salvar(comando.tipo, publicado.valor);
  };
}
