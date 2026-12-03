import type { AcaoDoPlano, AlertaDaFazenda, Visita } from '@central/dominio';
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

export const ROTEIRO_INICIAL = [
  'Cochos e distribuição',
  'Aguadas',
  'Estoque de suplemento',
  'Lotação e altura do pasto',
  'Escore do rebanho',
  'Sanitário',
  'Cercas e corredores',
  'Lançamentos da equipe',
] as const;
