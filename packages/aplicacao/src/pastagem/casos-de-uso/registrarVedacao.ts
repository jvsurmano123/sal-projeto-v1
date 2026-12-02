import {
  autorizar,
  criarDiaDaFazenda,
  criarVedacao,
  falha,
  type ErroDeDiaDaFazenda,
  type ErroDeVedacao,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { PastoNaoEncontrado } from '../ajusteDoPasto.ts';
import type {
  ChaveReutilizada,
  MotivoDaVedacao,
  RepositorioDeCadastroDoNucleo,
  VedacaoDoPasto,
  VedacaoSobreposta,
} from '../portasDoCadastro.ts';

export type ComandoDeRegistrarVedacao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: MotivoDaVedacao;
};

export type ErroDeRegistrarVedacao =
  | RecusaNaFazenda
  | FalhaDeConexao
  | PastoNaoEncontrado
  | ErroDeDiaDaFazenda
  | ErroDeVedacao
  | VedacaoSobreposta
  | ChaveReutilizada;

export type DependenciasDeRegistrarVedacao = {
  readonly cadastro: Pick<RepositorioDeCadastroDoNucleo, 'lerPasto' | 'guardarVedacao'>;
  readonly relogio: Relogio;
};

export function criarRegistrarVedacao(dependencias: DependenciasDeRegistrarVedacao) {
  return async function registrarVedacao(
    comando: ComandoDeRegistrarVedacao,
  ): Promise<Resultado<VedacaoDoPasto, ErroDeRegistrarVedacao>> {
    const { usuario, fazendaId, pastoId, motivo } = comando;
    const autorizado = autorizar(usuario, { tipo: 'registrar_vedacao' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const inicio = criarDiaDaFazenda(comando.inicio);
    if (!inicio.ok) return inicio;
    const fim = criarDiaDaFazenda(comando.fim);
    if (!fim.ok) return fim;
    const vedacao = criarVedacao({ inicio: inicio.valor, fim: fim.valor });
    if (!vedacao.ok) return vedacao;
    const pasto = await dependencias.cadastro.lerPasto(fazendaId, pastoId);
    if (!pasto.ok) return pasto;
    if (pasto.valor === null) return falha({ codigo: 'pasto_nao_encontrado', fazendaId, pastoId });
    return dependencias.cadastro.guardarVedacao({
      fazendaId,
      pastoId,
      vedacao: vedacao.valor,
      motivo,
      autorId: usuario.id,
      registradaEm: dependencias.relogio.agora(),
    });
  };
}
