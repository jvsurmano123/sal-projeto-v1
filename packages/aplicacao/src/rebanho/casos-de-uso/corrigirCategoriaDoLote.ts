import {
  autorizar,
  falha,
  type CategoriaAnimal,
  type CategoriaDoLote,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type {
  CategoriaRevisada,
  ChaveReutilizada,
  RepositorioDeCadastroDoNucleo,
  SituacaoDaRevisaoDeCategoria,
} from '../../pastagem/portasDoCadastro.ts';

export type ComandoDeCorrigirCategoriaDoLote = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly loteId: string;
  readonly categoria: CategoriaAnimal;
};

export type ErroDeCorrigirCategoriaDoLote =
  | RecusaNaFazenda
  | FalhaDeConexao
  | ChaveReutilizada
  | { readonly codigo: 'lote_nao_encontrado'; readonly fazendaId: string; readonly loteId: string }
  | { readonly codigo: 'lote_sem_categoria_a_revisar'; readonly loteId: string; readonly categoria: CategoriaDoLote }
  | {
      readonly codigo: 'revisao_de_categoria_nao_pendente';
      readonly loteId: string;
      readonly situacao: SituacaoDaRevisaoDeCategoria;
    };

export type DependenciasDeCorrigirCategoriaDoLote = {
  readonly cadastro: Pick<RepositorioDeCadastroDoNucleo, 'lerLoteParaRevisar' | 'guardarCategoriaRevisada'>;
  readonly relogio: Relogio;
};

export function criarCorrigirCategoriaDoLote(dependencias: DependenciasDeCorrigirCategoriaDoLote) {
  return async function corrigirCategoriaDoLote(
    comando: ComandoDeCorrigirCategoriaDoLote,
  ): Promise<Resultado<CategoriaRevisada, ErroDeCorrigirCategoriaDoLote>> {
    const { usuario, fazendaId, loteId, categoria } = comando;
    const autorizado = autorizar(usuario, { tipo: 'corrigir_categoria_do_lote' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const lido = await dependencias.cadastro.lerLoteParaRevisar(fazendaId, loteId);
    if (!lido.ok) return lido;
    const lote = lido.valor;
    if (lote === null) return falha({ codigo: 'lote_nao_encontrado', fazendaId, loteId });
    if (lote.categoria !== 'a_revisar') {
      return falha({ codigo: 'lote_sem_categoria_a_revisar', loteId, categoria: lote.categoria });
    }
    if (lote.revisaoDaImportacao !== 'pendente') {
      return falha({ codigo: 'revisao_de_categoria_nao_pendente', loteId, situacao: lote.revisaoDaImportacao });
    }
    return dependencias.cadastro.guardarCategoriaRevisada({
      fazendaId,
      loteId,
      categoria,
      revisorId: usuario.id,
      revisadaEm: dependencias.relogio.agora(),
    });
  };
}
