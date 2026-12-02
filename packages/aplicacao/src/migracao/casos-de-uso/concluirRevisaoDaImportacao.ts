import { autorizar, falha, sucesso, type Instante, type RecusaNaFazenda, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { RegistroDaConclusaoDaRevisao } from '../portas.ts';
import type { PedidoDaRevisaoDaImportacao } from './consultarRevisaoDaImportacao.ts';

export type RevisaoConcluida = { readonly revisorId: string; readonly concluidaEm: Instante };

export type ErroDeConcluirRevisaoDaImportacao =
  | RecusaNaFazenda
  | FalhaDeConexao
  | { readonly codigo: 'revisao_com_pendencias'; readonly faltam: number }
  | { readonly codigo: 'sem_importacao' };

export type DependenciasDeConcluirRevisaoDaImportacao = {
  readonly conclusao: RegistroDaConclusaoDaRevisao;
  readonly relogio: Relogio;
};

export function criarConcluirRevisaoDaImportacao(dependencias: DependenciasDeConcluirRevisaoDaImportacao) {
  return async function concluirRevisaoDaImportacao({
    usuario,
    fazendaId,
  }: PedidoDaRevisaoDaImportacao): Promise<Resultado<RevisaoConcluida, ErroDeConcluirRevisaoDaImportacao>> {
    const autorizado = autorizar(usuario, { tipo: 'corrigir_categoria_do_lote' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const registrada = await dependencias.conclusao.concluirRevisao({
      fazendaId,
      revisorId: usuario.id,
      concluidaEm: dependencias.relogio.agora(),
    });
    if (!registrada.ok) return registrada;
    const conclusao = registrada.valor;
    switch (conclusao.tipo) {
      case 'concluida':
        return sucesso({ revisorId: conclusao.revisorId, concluidaEm: conclusao.concluidaEm });
      case 'com_pendencias':
        return falha({ codigo: 'revisao_com_pendencias', faltam: conclusao.faltam });
      case 'sem_importacao':
        return falha({ codigo: 'sem_importacao' });
    }
  };
}
