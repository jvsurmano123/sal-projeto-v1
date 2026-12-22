import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  CONSULTORES_DA_FAZENDA,
  estaEmBranco,
  exigirPapel,
  type ContextoDoComando,
  type RecusaDoComando,
} from './registro.ts';
import type { RespostaNoComputador } from './respostaDoItem.ts';
import { roteiroComRespostas, roteiroSalvo, type ItemDoRoteiro } from './roteiroDaVisita.ts';

export const SITUACOES_DA_VISITA = ['agendada', 'em_andamento', 'concluida', 'cancelada'] as const;

export type Visita = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly consultorId: string;
  readonly dia: string;
  readonly hora: string;
  readonly objetivo: string;
  readonly situacao: (typeof SITUACOES_DA_VISITA)[number];
  readonly roteiro: ReadonlyArray<ItemDoRoteiro>;
  readonly kmInicial: number | null;
  readonly kmFinal: number | null;
  readonly checkinEm: string | null;
  readonly checkoutEm: string | null;
  readonly relatorio: string;
  readonly motivo: string | null;
  readonly roteiroVersaoId?: string | null | undefined;
};

export type NovaVisita = Pick<Visita, 'id' | 'fazendaId' | 'dia' | 'hora' | 'objetivo' | 'roteiro'>;

export type ComandoDaVisita =
  | { readonly tipo: 'agendar'; readonly visita: NovaVisita }
  | { readonly tipo: 'remarcar'; readonly dia: string; readonly hora: string }
  | { readonly tipo: 'cancelar'; readonly motivo: string }
  | { readonly tipo: 'fazer_checkin'; readonly kmInicial: number; readonly roteiroVersaoId?: string | undefined }
  | { readonly tipo: 'salvar_roteiro'; readonly roteiro: ReadonlyArray<ItemDoRoteiro> }
  | { readonly tipo: 'responder_itens'; readonly respostas: ReadonlyArray<RespostaNoComputador> }
  | { readonly tipo: 'fazer_checkout'; readonly kmFinal: number }
  | { readonly tipo: 'salvar_relatorio'; readonly relatorio: string };

export type RecusaDaVisita =
  | RecusaDoComando
  | { readonly codigo: 'km_final_menor_que_o_inicial' }
  | { readonly codigo: 'visita_de_outro_consultor' };

type Decisao = Resultado<Visita, RecusaDaVisita>;
type ComandoNaVisita = Exclude<ComandoDaVisita, { tipo: 'agendar' }>;

const SITUACAO_ESPERADA: Readonly<Record<ComandoNaVisita['tipo'], Visita['situacao']>> = {
  remarcar: 'agendada',
  cancelar: 'agendada',
  fazer_checkin: 'agendada',
  salvar_roteiro: 'em_andamento',
  responder_itens: 'em_andamento',
  fazer_checkout: 'em_andamento',
  salvar_relatorio: 'concluida',
};

function agendar(nova: NovaVisita, { autor }: ContextoDoComando): Decisao {
  const permitido = exigirPapel(autor, nova.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  return sucesso({
    ...nova,
    versao: 1,
    consultorId: autor.id,
    situacao: 'agendada',
    kmInicial: null,
    kmFinal: null,
    checkinEm: null,
    checkoutEm: null,
    relatorio: '',
    motivo: null,
  });
}

export function versaoFixada(atual: Pick<Visita, 'roteiroVersaoId'>, candidata: string | null): string | null {
  return atual.roteiroVersaoId ?? candidata;
}

function iniciar(
  atual: Visita,
  { kmInicial, roteiroVersaoId }: Extract<ComandoNaVisita, { tipo: 'fazer_checkin' }>,
  agora: string,
): Decisao {
  const versao = versaoFixada(atual, roteiroVersaoId ?? null);
  return sucesso({
    ...atual,
    situacao: 'em_andamento',
    kmInicial,
    checkinEm: agora,
    ...(versao === null ? {} : { roteiroVersaoId: versao }),
  });
}

function cancelar(atual: Visita, motivo: string): Decisao {
  if (estaEmBranco(motivo)) return falha({ codigo: 'motivo_obrigatorio' });
  return sucesso({ ...atual, situacao: 'cancelada', motivo: motivo.trim() });
}

function concluir(atual: Visita, kmFinal: number, agora: string): Decisao {
  if (atual.kmInicial !== null && kmFinal < atual.kmInicial) return falha({ codigo: 'km_final_menor_que_o_inicial' });
  return sucesso({ ...atual, situacao: 'concluida', kmFinal, checkoutEm: agora });
}

function aplicar(atual: Visita, comando: ComandoNaVisita, agora: string): Decisao {
  switch (comando.tipo) {
    case 'remarcar':
      return sucesso({ ...atual, dia: comando.dia, hora: comando.hora });
    case 'cancelar':
      return cancelar(atual, comando.motivo);
    case 'fazer_checkin':
      return iniciar(atual, comando, agora);
    case 'salvar_roteiro':
      return sucesso({ ...atual, roteiro: roteiroSalvo(atual.roteiro, comando.roteiro) });
    case 'responder_itens':
      return sucesso({ ...atual, roteiro: roteiroComRespostas(atual.roteiro, comando.respostas, agora) });
    case 'fazer_checkout':
      return concluir(atual, comando.kmFinal, agora);
    case 'salvar_relatorio':
      return sucesso({ ...atual, relatorio: comando.relatorio });
  }
}

export function decidirVisita(atual: Visita | null, comando: ComandoDaVisita, contexto: ContextoDoComando): Decisao {
  if (comando.tipo === 'agendar') return agendar(comando.visita, contexto);
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const permitido = exigirPapel(contexto.autor, atual.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (atual.consultorId !== contexto.autor.id) return falha({ codigo: 'visita_de_outro_consultor' });
  if (atual.situacao !== SITUACAO_ESPERADA[comando.tipo]) return falha({ codigo: 'situacao_nao_permite' });
  const aplicada = aplicar(atual, comando, contexto.agora);
  return aplicada.ok ? sucesso({ ...aplicada.valor, versao: atual.versao + 1 }) : aplicada;
}
