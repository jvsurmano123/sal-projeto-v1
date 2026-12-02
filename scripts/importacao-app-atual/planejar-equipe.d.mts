import type { LigacaoDeId } from './planejar-estrutura.mjs';

export declare const TABELA_DE_PERFIS: string;

export type MotivoDeRevisaoDeConsultor =
  | 'sem_fazenda'
  | 'fazenda_nao_importada'
  | 'sem_email'
  | 'sem_nome'
  | 'email_em_uso'
  | 'usuario_de_fazenda'
  | 'varios_na_fazenda'
  | 'cliente_com_responsavel';

export type ConsultorDeOrigem = {
  id: string;
  fazendaOrigemId: string | null;
  nome: string | null;
  email: string | null;
  usuarioTipo: 'maxima' | 'fazenda' | null;
  emailEmUsoPorOutro: boolean;
  jaEConsultor: boolean;
};

export type RevisaoDeConsultorExistente = {
  perfilOrigemId: string;
  motivo: MotivoDeRevisaoDeConsultor;
  fazendaId: string | null;
  usuarioId: string | null;
  resolvida: boolean;
};

export type EntradaDaEquipe = {
  origem: { consultores: ConsultorDeOrigem[] };
  destino: {
    ligacoes: LigacaoDeId[];
    clientePorFazenda: Record<string, string>;
    fusoPorFazenda: Record<string, string>;
    responsaveisPorCliente: Record<string, string[]>;
    revisoesDeConsultor: RevisaoDeConsultorExistente[];
  };
  gerarId: (chave: string) => string;
  agora: Date | string;
};

export type PlanoDaEquipe = {
  usuarios: { id: string; nome: string; email: string }[];
  equipe: { id: string; usuarioId: string }[];
  atribuicoes: { id: string; clienteId: string; consultorId: string; inicio: string }[];
  revisoesDeConsultor: {
    id: string;
    perfilOrigemId: string;
    motivo: MotivoDeRevisaoDeConsultor;
    fazendaId: string | null;
    usuarioId: string | null;
  }[];
  perfisResolvidos: string[];
  dePara: LigacaoDeId[];
};

export function motivoParaNaoCriarAPessoa(consultor: ConsultorDeOrigem): MotivoDeRevisaoDeConsultor | null;
export function planejarImportacaoDaEquipe(entrada: EntradaDaEquipe): PlanoDaEquipe;
