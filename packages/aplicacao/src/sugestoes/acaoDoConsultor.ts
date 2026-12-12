import {
  conferirQuemSugereACorrecao,
  falha,
  type ErroDeQuemDecideASugestao,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDaGravacaoDaSugestao, RepositorioDasSugestoes, SugestaoGravada } from './portas.ts';

export type AcaoDoConsultor =
  | { readonly acao: 'sugerir'; readonly fazendaId: string; readonly sugestaoId: string; readonly sacos: number | null }
  | { readonly acao: 'descartar'; readonly fazendaId: string; readonly sugestaoId: string; readonly motivo: string }
  | {
      readonly acao: 'marcar';
      readonly fazendaId: string;
      readonly eventoId: string;
      readonly sacos: number;
      readonly motivo: string;
    };

export type ComandoDaAcaoDoConsultor = { readonly usuario: UsuarioParaAutorizar } & AcaoDoConsultor;

export type ErroDaAcaoDoConsultor =
  ErroDeQuemDecideASugestao | FalhaDaGravacaoDaSugestao | { readonly codigo: 'motivo_obrigatorio' };

function semMotivo(motivo: string): boolean {
  return motivo.trim() === '';
}

export function criarAcaoDoConsultorNaSugestao(sugestoes: RepositorioDasSugestoes) {
  return (comando: ComandoDaAcaoDoConsultor): Promise<Resultado<SugestaoGravada, ErroDaAcaoDoConsultor>> => {
    const pode = conferirQuemSugereACorrecao(comando.usuario, comando.fazendaId);
    if (!pode.ok) return Promise.resolve(pode);
    const autorId = comando.usuario.id;
    if (comando.acao === 'descartar') {
      if (semMotivo(comando.motivo)) return Promise.resolve(falha({ codigo: 'motivo_obrigatorio' }));
      return sugestoes.descartar({ ...comando, motivo: comando.motivo.trim(), autorId });
    }
    if (comando.acao === 'sugerir') {
      return sugestoes.enviarDoConsultor({
        fazendaId: comando.fazendaId,
        sugestaoId: comando.sugestaoId,
        eventoId: null,
        sacos: comando.sacos,
        motivo: null,
        autorId,
      });
    }
    if (semMotivo(comando.motivo)) return Promise.resolve(falha({ codigo: 'motivo_obrigatorio' }));
    return sugestoes.enviarDoConsultor({
      fazendaId: comando.fazendaId,
      sugestaoId: null,
      eventoId: comando.eventoId,
      sacos: comando.sacos,
      motivo: comando.motivo.trim(),
      autorId,
    });
  };
}
