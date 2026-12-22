import type {
  AcaoDoPlano,
  AlertaDaFazenda,
  EstadoDaAcaoNoRelatorio,
  RelatorioAEntregar,
  SituacaoDoItem,
  Visita,
} from '@central/dominio';
import { PALAVRA_DA_ACAO_NO_RELATORIO, PALAVRA_DA_SITUACAO } from '@central/dominio';
import type { EstadoDoSelo } from '@central/ui';

type Selo = { readonly estado: EstadoDoSelo; readonly palavra: string };

export const ROTULO_DA_AREA: Readonly<Record<AcaoDoPlano['area'], string>> = {
  nutricao: 'Nutrição',
  pastagem: 'Pastagem',
  rebanho: 'Rebanho',
  sanitario: 'Sanitário',
  gestao: 'Gestão',
};

export const ROTULO_DA_PRIORIDADE: Readonly<Record<AcaoDoPlano['prioridade'], string>> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

export const SELO_DA_VISITA: Readonly<Record<Visita['situacao'], Selo>> = {
  agendada: { estado: 'info', palavra: 'Agendada' },
  em_andamento: { estado: 'warning', palavra: 'Em andamento' },
  concluida: { estado: 'ok', palavra: 'Concluída' },
  cancelada: { estado: 'offline', palavra: 'Cancelada' },
};

export const SELO_DA_GRAVIDADE: Readonly<Record<AlertaDaFazenda['gravidade'], Selo>> = {
  critico: { estado: 'danger', palavra: 'Crítico' },
  atencao: { estado: 'warning', palavra: 'Atenção' },
};

export function estaVencida(acao: AcaoDoPlano, hoje: string): boolean {
  return acao.situacao === 'aberta' && acao.prazo < hoje;
}

export function seloDaAcao(acao: AcaoDoPlano, hoje: string): Selo {
  if (estaVencida(acao, hoje)) return { estado: 'danger', palavra: 'Vencida' };
  switch (acao.situacao) {
    case 'aberta':
      return { estado: 'info', palavra: 'Aberta' };
    case 'feita':
      return { estado: 'warning', palavra: 'Feita · validar' };
    case 'validada':
      return { estado: 'ok', palavra: 'Validada' };
    case 'cancelada':
      return { estado: 'offline', palavra: 'Cancelada' };
  }
}

export const SELO_DO_ITEM: Readonly<Record<SituacaoDoItem, Selo>> = {
  ok: { estado: 'ok', palavra: PALAVRA_DA_SITUACAO.ok },
  atencao: { estado: 'warning', palavra: PALAVRA_DA_SITUACAO.atencao },
  problema: { estado: 'danger', palavra: PALAVRA_DA_SITUACAO.problema },
};

const ESTADO_DO_COMBINADO: Readonly<Record<EstadoDaAcaoNoRelatorio, EstadoDoSelo>> = {
  cumprida: 'ok',
  feita_a_conferir: 'warning',
  aberta: 'info',
  vencida: 'danger',
};

export function seloDoCombinado(estado: EstadoDaAcaoNoRelatorio): Selo {
  return { estado: ESTADO_DO_COMBINADO[estado], palavra: PALAVRA_DA_ACAO_NO_RELATORIO[estado] };
}

const DIAS_DO_AVISO = 3;

export function seloDoPrazo({ situacao, diasRestantes, texto }: RelatorioAEntregar): Selo {
  if (situacao === 'atrasado') return { estado: 'danger', palavra: texto };
  return { estado: diasRestantes <= DIAS_DO_AVISO ? 'warning' : 'info', palavra: texto };
}

const FUSO_DA_MAXIMA = 'America/Cuiaba';
const FORMATO_DA_HORA = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short', timeZone: FUSO_DA_MAXIMA });
const FORMATO_DO_DIA = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: FUSO_DA_MAXIMA,
});

export function horaDe(instante: string): string {
  return FORMATO_DA_HORA.format(new Date(instante));
}

export function diaEMesDe(instante: string): string {
  return FORMATO_DO_DIA.format(new Date(instante));
}

export function diaEHoraDe(instante: string): string {
  return `${diaEMesDe(instante)} às ${horaDe(instante)}`;
}

export function contar(quantidade: number, um: string, varios: string): string {
  return `${String(quantidade)} ${quantidade === 1 ? um : varios}`;
}

export function daFazenda(nome: string): string {
  if (/^(Fazenda|Estância|Chácara|Agropecuária)\b/u.test(nome)) return `da ${nome}`;
  return /^(Sítio|Rancho|Haras|Retiro)\b/u.test(nome) ? `do ${nome}` : `de ${nome}`;
}

export const SEM_ROTEIRO_PUBLICADO = 'Ainda não há roteiro publicado nos Padrões Máxima. Registre observações e fotos.';

const ROTEIRO_INICIAL = [
  'Cochos e distribuição',
  'Aguadas',
  'Estoque de suplemento',
  'Lotação e altura do pasto',
  'Escore do rebanho',
  'Sanitário',
  'Cercas e corredores',
  'Lançamentos da equipe',
] as const;

export const ROTEIRO_EM_BRANCO: Visita['roteiro'] = ROTEIRO_INICIAL.map((item) => ({
  item,
  resposta: null,
  observacao: '',
}));
