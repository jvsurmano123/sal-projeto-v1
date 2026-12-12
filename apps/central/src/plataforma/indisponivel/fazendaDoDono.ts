import { falha } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type {
  ErroDeExemplo,
  ExemplosDaFazenda,
  LidoDaFazenda,
  ResultadoDoComando,
} from '../../funcionalidades/fazenda-do-dono/portas.ts';

const MOTIVO = 'A leitura ainda não vem do banco para esta tela do dono.';

function leitura<T>(): (fazendaId: string) => Promise<Resultado<LidoDaFazenda<T>, ErroDeExemplo>> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

function comando(): ResultadoDoComando {
  return Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

function leituraComCompetencia<T>(): (
  fazendaId: string,
  competencia: string,
) => Promise<Resultado<LidoDaFazenda<T>, ErroDeExemplo>> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const exemplosDaFazendaIndisponiveis: ExemplosDaFazenda = {
  lerInicio: leitura(),
  lerRebanho: leitura(),
  lerPastagem: leitura(),
  lerNutricao: leitura(),
  lerPlanoTatico: leitura(),
  lerEstoque: leitura(),
  lerEntregas: leitura(),
  lerRevisoes: leitura(),
  lerDocumentos: leitura(),
  lerExtratoDeDespesas: leituraComCompetencia(),
  lerLinhaDoTempo: leitura(),
  lerDistribuicoes: leitura(),
  lerAjuda: leitura(),
  lerBusca: () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO })),
  lerAvisos: leitura(),
  lerAjustes: leitura(),
  lerPreferencias: leitura(),
  lerEventosParaAvaliar: leitura(),
  marcarEntregaLida: comando,
  decidirRevisao: comando,
  salvarAjustes: comando,
  responderNotaRapida: comando,
  gerarLinkDaEntrega: () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO })),
};
