import {
  autorizar,
  falha,
  paraDiaDaFazenda,
  publicarRascunho,
  validarPlanoDeTratos,
  VERSAO_REGRA_DO_PLANO_DE_TRATOS,
  type ErroDePublicacao,
  type ErroDoPlanoDeTratos,
  type Fuso,
  type PlanoDeTratosInformado,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { DocumentoComRevisao, RascunhoDesatualizado } from '../../documento-versionado/portas.ts';
import { lerCadastroDoPlanoDeTratos } from '../cadastroDoPlanoDeTratos.ts';
import type { DependenciasDoPlanoDeTratos } from './salvarRascunhoDosTratos.ts';

export type ComandoDePublicarTratos = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ano: number;
  readonly fusoDaFazenda: Fuso;
};

export type ErroDePublicarTratos =
  RecusaNaFazenda | FalhaDeConexao | RascunhoDesatualizado | ErroDePublicacao<ErroDoPlanoDeTratos>;

export type DependenciasDePublicarTratos = DependenciasDoPlanoDeTratos & { readonly relogio: Relogio };

export function criarPublicarTratos(dependencias: DependenciasDePublicarTratos) {
  return async function publicarTratos(
    comando: ComandoDePublicarTratos,
  ): Promise<Resultado<DocumentoComRevisao<PlanoDeTratosInformado>, ErroDePublicarTratos>> {
    const { fazendaId, ano } = comando;
    const autorizado = autorizar(comando.usuario, { tipo: 'publicar_tratos' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const documento = await dependencias.planosDeTratos.buscar(fazendaId, ano);
    if (documento?.rascunho === null || documento === undefined) return falha({ codigo: 'sem_rascunho' });
    const cadastro = await lerCadastroDoPlanoDeTratos(dependencias.cadastro, fazendaId);
    if (!cadastro.ok) return cadastro;
    const publicado = publicarRascunho(documento, {
      dia: paraDiaDaFazenda(dependencias.relogio.agora(), comando.fusoDaFazenda),
      versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PLANO_DE_TRATOS },
      validar: (plano: PlanoDeTratosInformado) => validarPlanoDeTratos(plano, cadastro.valor),
    });
    if (!publicado.ok) return publicado;
    return dependencias.planosDeTratos.guardar(fazendaId, ano, {
      documento: publicado.valor,
      revisaoEsperada: documento.revisao,
    });
  };
}
