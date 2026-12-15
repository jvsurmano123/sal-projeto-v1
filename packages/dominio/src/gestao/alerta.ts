import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  CONSULTORES_DA_FAZENDA,
  estaEmBranco,
  exigirPapel,
  type ContextoDoComando,
  type RecusaDoComando,
} from './registro.ts';

export const SITUACOES_DO_ALERTA = ['aberto', 'tratado', 'fechado'] as const;
export const GRAVIDADES_DO_ALERTA = ['critico', 'atencao'] as const;
export const TIPOS_DO_ALERTA = [
  'fazenda_sem_lancamentos',
  'acao_vencida',
  'mortalidade_anormal',
  'estoque_acabando',
  'sanitario_atrasado',
  'categoria_sem_plano_no_pan',
  'renovacao_proxima',
  'visita_fora_da_frequencia',
  'relatorio_atrasado',
  'fechamento_atrasado',
  'pan_atrasado',
] as const;

export const TIPOS_DE_ENTREGA_ATRASADA = ['relatorio_atrasado', 'fechamento_atrasado', 'pan_atrasado'] as const;

export type AlertaDaFazenda = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly tipo: (typeof TIPOS_DO_ALERTA)[number];
  readonly gravidade: (typeof GRAVIDADES_DO_ALERTA)[number];
  readonly titulo: string;
  readonly detalhe: string;
  readonly abertoEm: string;
  readonly situacao: (typeof SITUACOES_DO_ALERTA)[number];
  readonly justificativa: string | null;
  readonly tratadoPor: string | null;
  readonly tratadoEm: string | null;
};

export type ComandoDoAlerta = { readonly tipo: 'tratar'; readonly justificativa: string };

export function decidirAlerta(
  atual: AlertaDaFazenda | null,
  comando: ComandoDoAlerta,
  { autor, agora }: ContextoDoComando,
): Resultado<AlertaDaFazenda, RecusaDoComando> {
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const permitido = exigirPapel(autor, atual.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (estaEmBranco(comando.justificativa)) return falha({ codigo: 'motivo_obrigatorio' });
  if (atual.situacao !== 'aberto') return falha({ codigo: 'situacao_nao_permite' });
  return sucesso({
    ...atual,
    versao: atual.versao + 1,
    situacao: 'tratado',
    justificativa: comando.justificativa.trim(),
    tratadoPor: autor.id,
    tratadoEm: agora,
  });
}
