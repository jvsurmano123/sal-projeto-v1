import type {
  DocumentoDaFazenda,
  DocumentosDaFazenda,
  SecaoDoDossie,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { nomeDoDocumento, type LinhaDoDocumento } from './entregasDaFazenda.ts';
import { diaCompleto } from './formatos.ts';

export type LinhaDoDocumentoPublicado = LinhaDoDocumento & {
  readonly numero: number | null;
  readonly vigente_desde: string | null;
};

const TIPO_DO_DOCUMENTO: Readonly<Record<string, string>> = {
  relatorio_visita: 'Relatório',
  fechamento_consumo: 'Fechamento',
  retrospectiva: 'Retrospectiva',
  dossie_credito: 'Dossiê',
};

const MESES_DO_DOSSIE = 24;

export const SECOES_DO_DOSSIE: ReadonlyArray<SecaoDoDossie> = [
  { rotulo: 'Rebanho e evolução', padrao: 'sim', dinheiro: 'nao' },
  { rotulo: 'Produção (arrobas) e índices', padrao: 'sim', dinheiro: 'nao' },
  { rotulo: 'Pastagem e carga suporte', padrao: 'sim', dinheiro: 'nao' },
  { rotulo: 'Documentos ambientais e sanitários', padrao: 'sim', dinheiro: 'nao' },
  { rotulo: 'Custos de suplementação (R$)', padrao: 'nao', dinheiro: 'sim' },
];

function documentoDaLinha(linha: LinhaDoDocumentoPublicado, anoAtual: number): DocumentoDaFazenda {
  return {
    id: linha.id,
    nome: nomeDoDocumento(linha),
    ligacao: linha.numero === null ? null : `v${String(linha.numero)} publicada`,
    tipo: TIPO_DO_DOCUMENTO[linha.tipo] ?? 'Plano',
    validade: linha.ano === null ? null : diaCompleto(`${String(linha.ano)}-12-31`),
    situacao: linha.ano !== null && linha.ano < anoAtual ? 'vencido' : 'em_dia',
    diasParaVencer: null,
  };
}

function periodoAte(hoje: string): string {
  const fim = new Date(`${hoje}T12:00:00Z`);
  const inicio = new Date(fim);
  inicio.setUTCMonth(inicio.getUTCMonth() - MESES_DO_DOSSIE);
  const mes = (data: Date) => data.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${mes(inicio)} – ${mes(fim)} (${String(MESES_DO_DOSSIE)} meses)`;
}

export function documentosDaFazenda(
  linhas: ReadonlyArray<LinhaDoDocumentoPublicado>,
  hoje: string,
): DocumentosDaFazenda {
  const anoAtual = Number(hoje.slice(0, 4));
  return {
    documentos: linhas
      .toSorted((a, b) => (b.ano ?? 0) - (a.ano ?? 0) || nomeDoDocumento(a).localeCompare(nomeDoDocumento(b), 'pt-BR'))
      .map((linha) => documentoDaLinha(linha, anoAtual)),
    finalidadeDoDossie: 'crédito rural',
    periodoDoDossie: periodoAte(hoje),
    secoesDoDossie: SECOES_DO_DOSSIE,
  };
}
