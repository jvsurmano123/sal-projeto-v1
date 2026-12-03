import {
  autorizar,
  validarPlanoDeTratos,
  type ErroDoPlanoDeTratos,
  type PlanoDeTratosInformado,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { DocumentoComRevisao, RascunhoDesatualizado } from '../../documento-versionado/portas.ts';
import { guardarRascunhoInteiro, type DocumentoDoAno } from '../../documento-versionado/rascunhoInteiro.ts';
import { lerCadastroDoPlanoDeTratos } from '../cadastroDoPlanoDeTratos.ts';
import type { LeitorDoCadastroDoPlanoDeTratos, RepositorioDoPlanoDeTratos } from '../portas.ts';

export type ComandoDeSalvarRascunhoDosTratos = DocumentoDoAno & {
  readonly usuario: UsuarioParaAutorizar;
  readonly plano: PlanoDeTratosInformado;
};

export type ErroDeSalvarRascunhoDosTratos =
  RecusaNaFazenda | FalhaDeConexao | ErroDoPlanoDeTratos | RascunhoDesatualizado;

export type DependenciasDoPlanoDeTratos = {
  readonly planosDeTratos: RepositorioDoPlanoDeTratos;
  readonly cadastro: LeitorDoCadastroDoPlanoDeTratos;
};

export function criarSalvarRascunhoDosTratos(dependencias: DependenciasDoPlanoDeTratos) {
  return async function salvarRascunhoDosTratos(
    comando: ComandoDeSalvarRascunhoDosTratos,
  ): Promise<Resultado<DocumentoComRevisao<PlanoDeTratosInformado>, ErroDeSalvarRascunhoDosTratos>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'editar_tratos' }, { id: comando.fazendaId });
    if (!autorizado.ok) return autorizado;
    const cadastro = await lerCadastroDoPlanoDeTratos(dependencias.cadastro, comando.fazendaId);
    if (!cadastro.ok) return cadastro;
    const plano = validarPlanoDeTratos(comando.plano, cadastro.valor);
    if (!plano.ok) return plano;
    return guardarRascunhoInteiro(dependencias.planosDeTratos, comando, plano.valor);
  };
}
