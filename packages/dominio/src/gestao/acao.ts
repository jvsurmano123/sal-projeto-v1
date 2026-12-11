import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  CONSULTORES_DA_FAZENDA,
  DONOS_DA_FAZENDA,
  estaEmBranco,
  exigirPapel,
  type ContextoDoComando,
  type RecusaDoComando,
} from './registro.ts';

export const SITUACOES_DA_ACAO = ['aberta', 'feita', 'validada', 'cancelada'] as const;
export const AREAS_DA_ACAO = ['nutricao', 'pastagem', 'rebanho', 'sanitario', 'gestao'] as const;
export const PRIORIDADES_DA_ACAO = ['baixa', 'media', 'alta'] as const;
export const ORIGENS_DA_ACAO = ['avulsa', 'visita', 'alerta'] as const;

export type SituacaoDaAcao = (typeof SITUACOES_DA_ACAO)[number];

export type AcaoDoPlano = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly titulo: string;
  readonly detalhe: string;
  readonly area: (typeof AREAS_DA_ACAO)[number];
  readonly prioridade: (typeof PRIORIDADES_DA_ACAO)[number];
  readonly origem: (typeof ORIGENS_DA_ACAO)[number];
  readonly origemId: string | null;
  readonly retiroId: string | null;
  readonly prazo: string;
  readonly responsavelId: string;
  readonly situacao: SituacaoDaAcao;
  readonly motivo: string | null;
  readonly feitaPor: string | null;
  readonly feitaEm: string | null;
  readonly validadaPor: string | null;
  readonly validadaEm: string | null;
  readonly criadaPor: string;
};

export type NovaAcao = Pick<
  AcaoDoPlano,
  | 'id'
  | 'fazendaId'
  | 'titulo'
  | 'detalhe'
  | 'area'
  | 'prioridade'
  | 'origem'
  | 'origemId'
  | 'retiroId'
  | 'prazo'
  | 'responsavelId'
>;

export type ComandoDaAcao =
  | { readonly tipo: 'criar'; readonly acao: NovaAcao }
  | { readonly tipo: 'marcar_feita' }
  | { readonly tipo: 'validar' }
  | { readonly tipo: 'reabrir'; readonly motivo: string }
  | { readonly tipo: 'cancelar'; readonly motivo: string };

export type ComentarioDaAcao = {
  readonly id: string;
  readonly acaoId: string;
  readonly versao: 1;
  readonly autorId: string;
  readonly texto: string;
  readonly criadoEm: string;
};

export type ComandoDoComentario = {
  readonly tipo: 'criar';
  readonly comentario: Pick<ComentarioDaAcao, 'id' | 'acaoId' | 'texto'>;
};

type Decisao = Resultado<AcaoDoPlano, RecusaDoComando>;

const QUEM_CRIA = [...CONSULTORES_DA_FAZENDA, ...DONOS_DA_FAZENDA, 'gerente'] as const;
const QUEM_MARCA_QUALQUER_UMA = [...DONOS_DA_FAZENDA, 'gerente', ...CONSULTORES_DA_FAZENDA] as const;
const QUEM_MARCA_SE_RESPONSAVEL = ['capataz', 'vaqueiro', 'suplementador'] as const;

function criar(nova: NovaAcao, { autor }: ContextoDoComando): Decisao {
  const permitido = exigirPapel(autor, nova.fazendaId, QUEM_CRIA);
  if (!permitido.ok) return permitido;
  return sucesso({
    ...nova,
    versao: 1,
    situacao: 'aberta',
    motivo: null,
    feitaPor: null,
    feitaEm: null,
    validadaPor: null,
    validadaEm: null,
    criadaPor: autor.id,
  });
}

function marcarFeita(atual: AcaoDoPlano, { autor, agora }: ContextoDoComando): Decisao {
  const ehResponsavel = atual.responsavelId === autor.id;
  const permitidos = ehResponsavel
    ? [...QUEM_MARCA_QUALQUER_UMA, ...QUEM_MARCA_SE_RESPONSAVEL]
    : QUEM_MARCA_QUALQUER_UMA;
  const permitido = exigirPapel(autor, atual.fazendaId, permitidos);
  if (!permitido.ok) return permitido;
  if (atual.situacao !== 'aberta') return falha({ codigo: 'situacao_nao_permite' });
  return sucesso({
    ...atual,
    versao: atual.versao + 1,
    situacao: 'feita',
    motivo: null,
    feitaPor: autor.id,
    feitaEm: agora,
  });
}

function validar(atual: AcaoDoPlano, { autor, agora }: ContextoDoComando): Decisao {
  const permitido = exigirPapel(autor, atual.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (atual.situacao !== 'feita') return falha({ codigo: 'situacao_nao_permite' });
  return sucesso({
    ...atual,
    versao: atual.versao + 1,
    situacao: 'validada',
    validadaPor: autor.id,
    validadaEm: agora,
  });
}

function encerrarComMotivo(
  atual: AcaoDoPlano,
  comando: Extract<ComandoDaAcao, { motivo: string }>,
  { autor }: ContextoDoComando,
): Decisao {
  const permitido = exigirPapel(autor, atual.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (estaEmBranco(comando.motivo)) return falha({ codigo: 'motivo_obrigatorio' });
  const esperada: SituacaoDaAcao = comando.tipo === 'reabrir' ? 'feita' : 'aberta';
  if (atual.situacao !== esperada) return falha({ codigo: 'situacao_nao_permite' });
  return sucesso({
    ...atual,
    versao: atual.versao + 1,
    situacao: comando.tipo === 'reabrir' ? 'aberta' : 'cancelada',
    motivo: comando.motivo.trim(),
    feitaPor: null,
    feitaEm: null,
  });
}

export function decidirAcao(atual: AcaoDoPlano | null, comando: ComandoDaAcao, contexto: ContextoDoComando): Decisao {
  if (comando.tipo === 'criar') return criar(comando.acao, contexto);
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  switch (comando.tipo) {
    case 'marcar_feita':
      return marcarFeita(atual, contexto);
    case 'validar':
      return validar(atual, contexto);
    case 'reabrir':
    case 'cancelar':
      return encerrarComMotivo(atual, comando, contexto);
  }
}

export function decidirComentario(
  atual: ComentarioDaAcao | null,
  comando: ComandoDoComentario,
  { autor, agora }: ContextoDoComando,
): Resultado<ComentarioDaAcao, RecusaDoComando> {
  if (atual !== null) return falha({ codigo: 'situacao_nao_permite' });
  if (estaEmBranco(comando.comentario.texto)) return falha({ codigo: 'motivo_obrigatorio' });
  return sucesso({
    ...comando.comentario,
    versao: 1,
    autorId: autor.id,
    texto: comando.comentario.texto.trim(),
    criadoEm: agora,
  });
}
