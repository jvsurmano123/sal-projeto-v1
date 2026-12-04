import type { DadosDaLinhaDoTempoDaTelaDeVisao, EventoDaLinhaDoTempoDaTelaDeVisao } from '@central/aplicacao';
import { contarDiasEntre, criarDiaDaFazenda } from '@central/dominio';
import { morreuNoEvento, tipoDoEvento, tituloDoEvento } from './eventosDoFeed.ts';

export type EventoLido = {
  readonly id: string;
  readonly tipo: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly payload: unknown;
};

export type EntregaLida = {
  readonly id: string;
  readonly entregue_em: string;
  readonly tipo: string;
  readonly ano: number | null;
  readonly numero: number;
};

export type VisitaLida = {
  readonly id: string;
  readonly dia: string;
  readonly hora: string;
  readonly objetivo: string;
  readonly consultor_id: string;
  readonly situacao: string;
};

export type AcaoLida = {
  readonly id: string;
  readonly titulo: string;
  readonly feita_em: string | null;
  readonly validada_em: string | null;
  readonly situacao: string;
};

export type AlertaLido = {
  readonly id: string;
  readonly titulo: string;
  readonly detalhe: string;
  readonly gravidade: string;
  readonly aberto_em: string;
  readonly situacao: string;
};

export type LidoDaLinhaDoTempo = {
  readonly hojeIso: string;
  readonly fuso: string;
  readonly autores: ReadonlyMap<string, string>;
  readonly pastos: ReadonlyMap<string, string>;
  readonly eventos: ReadonlyArray<EventoLido>;
  readonly entregas: ReadonlyArray<EntregaLida>;
  readonly visitas: ReadonlyArray<VisitaLida>;
  readonly acoes: ReadonlyArray<AcaoLida>;
  readonly alertas: ReadonlyArray<AlertaLido>;
};

const PERIODOS = [
  { dias: 7, rotulo: 'Últimos 7 dias' },
  { dias: 30, rotulo: 'Últimos 30 dias' },
  { dias: 90, rotulo: 'Últimos 90 dias' },
];

const REGRA =
  'Cada perfil vê só o que já poderia ver (D-606): o dono não vê notas privadas nem alertas internos; quem não vê R$ não vê valores. Sem comentários no feed (D-607).';

const EQUIPE_MAXIMA = 'Equipe Máxima';

function horaNoFuso(instante: string, fuso: string): string {
  const data = new Date(instante);
  if (Number.isNaN(data.getTime())) return '--:--';
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: fuso,
  }).format(data);
}

function rotuloDoDia(diaIso: string, diasAtras: number): string {
  const [ano, mes, dia] = diaIso.split('-');
  if (ano === undefined || mes === undefined || dia === undefined) return diaIso;
  const rotulo = `${dia}/${mes}/${ano}`;
  return diasAtras === 0 ? `Hoje · ${rotulo}` : rotulo;
}

function diasAtras(diaIso: string, hojeIso: string): number {
  const dia = criarDiaDaFazenda(diaIso);
  const hoje = criarDiaDaFazenda(hojeIso);
  if (!dia.ok || !hoje.ok) return 0;
  const diferenca = contarDiasEntre(dia.valor, hoje.valor);
  return diferenca < 0 ? 0 : diferenca;
}

function eventoDoLivro(evento: EventoLido, lido: LidoDaLinhaDoTempo): EventoDaLinhaDoTempoDaTelaDeVisao | undefined {
  const tipo = tipoDoEvento(evento.tipo);
  if (tipo === undefined) return undefined;
  const titulo = tituloDoEvento(evento, lido.pastos);
  if (titulo === null) return undefined;
  const atras = diasAtras(evento.dia_fato, lido.hojeIso);
  return {
    id: evento.id,
    dia: rotuloDoDia(evento.dia_fato, atras),
    hora: horaNoFuso(evento.registrado_em, lido.fuso),
    tipo,
    titulo,
    detalhe: `Evento do ${tipo === 'rebanho' ? 'rebanho' : 'pasto'} · ${lido.autores.get(evento.autor_id) ?? EQUIPE_MAXIMA}`,
    diasAtras: atras,
    destino: tipo === 'rebanho' ? 'historicos-do-rebanho' : 'pastos',
    gravidade: morreuNoEvento(evento.tipo, evento.payload) ? 'danger' : 'neutro',
  };
}

function dasEntregas(lido: LidoDaLinhaDoTempo): EventoDaLinhaDoTempoDaTelaDeVisao[] {
  return lido.entregas.map((entrega) => {
    const atras = diasAtras(entrega.entregue_em.slice(0, 10), lido.hojeIso);
    return {
      id: `entrega-${entrega.id}`,
      dia: rotuloDoDia(entrega.entregue_em.slice(0, 10), atras),
      hora: horaNoFuso(entrega.entregue_em, lido.fuso),
      tipo: 'entrega',
      titulo: `Entrega · ${entrega.tipo}${entrega.ano === null ? '' : ` ${String(entrega.ano)}`} · v${String(entrega.numero)}`,
      detalhe: 'Entrega registrada ao cliente',
      diasAtras: atras,
      destino: 'entregas',
      gravidade: 'informativo',
    };
  });
}

function dasVisitas(lido: LidoDaLinhaDoTempo): EventoDaLinhaDoTempoDaTelaDeVisao[] {
  return lido.visitas.map((visita) => ({
    id: `visita-${visita.id}`,
    dia: rotuloDoDia(visita.dia, diasAtras(visita.dia, lido.hojeIso)),
    hora: visita.hora.slice(0, 5),
    tipo: 'visita',
    titulo: `Visita técnica · ${lido.autores.get(visita.consultor_id) ?? EQUIPE_MAXIMA}`,
    detalhe: visita.objetivo,
    diasAtras: diasAtras(visita.dia, lido.hojeIso),
    destino: 'visitas',
    gravidade: 'neutro',
  }));
}

function dasAcoes(lido: LidoDaLinhaDoTempo): EventoDaLinhaDoTempoDaTelaDeVisao[] {
  return lido.acoes.flatMap((acao) => {
    if (acao.situacao !== 'feita' && acao.situacao !== 'validada') return [];
    const instante = acao.validada_em ?? acao.feita_em;
    if (instante === null) return [];
    const dia = instante.slice(0, 10);
    const atras = diasAtras(dia, lido.hojeIso);
    return [
      {
        id: `acao-${acao.id}`,
        dia: rotuloDoDia(dia, atras),
        hora: horaNoFuso(instante, lido.fuso),
        tipo: 'acao' as const,
        titulo: `Ação ${acao.situacao === 'validada' ? 'validada' : 'concluída'}: ${acao.titulo}`,
        detalhe: 'Ação do plano',
        diasAtras: atras,
        destino: 'acoes' as const,
        gravidade: 'ok' as const,
      },
    ];
  });
}

function dosAlertas(lido: LidoDaLinhaDoTempo): EventoDaLinhaDoTempoDaTelaDeVisao[] {
  return lido.alertas.map((alerta) => {
    const dia = alerta.aberto_em.slice(0, 10);
    const atras = diasAtras(dia, lido.hojeIso);
    return {
      id: `alerta-${alerta.id}`,
      dia: rotuloDoDia(dia, atras),
      hora: horaNoFuso(alerta.aberto_em, lido.fuso),
      tipo: 'alerta',
      titulo: `Alerta: ${alerta.titulo}`,
      detalhe: alerta.detalhe,
      diasAtras: atras,
      destino: 'alertas',
      gravidade: alerta.gravidade === 'critico' ? 'danger' : 'informativo',
    };
  });
}

export function linhaDoTempoDaFazenda(lido: LidoDaLinhaDoTempo): DadosDaLinhaDoTempoDaTelaDeVisao {
  const eventos = [
    ...lido.eventos.flatMap((evento) => {
      const convertido = eventoDoLivro(evento, lido);
      return convertido === undefined ? [] : [convertido];
    }),
    ...dasEntregas(lido),
    ...dasVisitas(lido),
    ...dasAcoes(lido),
    ...dosAlertas(lido),
  ]
    .filter((evento) => evento.diasAtras <= 90)
    .sort((a, b) => a.diasAtras - b.diasAtras || b.hora.localeCompare(a.hora));
  return { periodos: PERIODOS, regra: REGRA, eventos };
}
