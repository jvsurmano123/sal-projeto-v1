import type { DadosTecnicosDoChamado, SituacaoDoChamado } from '@central/dominio';

export type RespostaDoSuporte = {
  readonly texto: string;
  readonly respondidoPor: string | null;
  readonly respondidoEm: string;
};

export type ChamadoDoSuporte = {
  readonly id: string;
  readonly autorNome: string;
  readonly rota: string;
  readonly descricao: string;
  readonly criadoEm: string;
  readonly situacao: SituacaoDoChamado;
  readonly dadosTecnicos: DadosTecnicosDoChamado | null;
  readonly resposta: RespostaDoSuporte | null;
};

export type CapturaDoChamado = { readonly tipo: 'sem_captura' } | { readonly tipo: 'imagem'; readonly url: string };

export type FiltroDosChamados = 'abertos' | 'respondidos' | 'todos';
