import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import { numeroOuSemBase } from './celulasDaPlanilha.ts';
import type { RespostaDeSatisfacao, SatisfacaoDeExemplo } from '../tiposDosCustos.ts';

export type FiltroDasRespostas = 'todas' | 'com_comentario' | 'baixas';

export const ROTULO_DO_FILTRO_DAS_RESPOSTAS: Readonly<Record<FiltroDasRespostas, string>> = {
  todas: 'Todas',
  com_comentario: 'Com comentário',
  baixas: 'Notas baixas',
};

export function notaBaixa(resposta: RespostaDeSatisfacao): boolean {
  return resposta.escala === '1 a 5' ? resposta.nota <= 2 : resposta.nota <= 6;
}

export function filtrarRespostas(respostas: ReadonlyArray<RespostaDeSatisfacao>, filtro: FiltroDasRespostas) {
  if (filtro === 'com_comentario') return respostas.filter(({ comentario }) => comentario !== '');
  if (filtro === 'baixas') return respostas.filter(notaBaixa);
  return respostas;
}

function abaPorConsultor(satisfacao: SatisfacaoDeExemplo): AbaDaPlanilha {
  return {
    nome: 'Por consultor',
    colunas: [
      { titulo: 'Consultor', largura: 26 },
      { titulo: 'NPS', largura: 10 },
      { titulo: 'Nota da visita', largura: 14 },
      { titulo: 'Observação', largura: 40 },
    ],
    linhas: satisfacao.consultores.map((consultor) => [
      consultor.nome,
      numeroOuSemBase(consultor.nps),
      numeroOuSemBase(consultor.visita),
      consultor.observacao,
    ]),
  };
}

export function abasDaPlanilhaDaSatisfacao(
  satisfacao: SatisfacaoDeExemplo,
  filtro: FiltroDasRespostas,
): ReadonlyArray<AbaDaPlanilha> {
  const respostas = filtrarRespostas(satisfacao.respostas, filtro);
  return [
    {
      nome: 'Resumo',
      colunas: [
        { titulo: 'Indicador', largura: 30 },
        { titulo: 'Valor', largura: 30 },
      ],
      linhas: [
        ['Região', satisfacao.regiao],
        ['Trimestre', satisfacao.trimestre],
        ['NPS do trimestre', numeroOuSemBase(satisfacao.nps)],
        ['Donos que responderam', satisfacao.respondentes],
        ['Donos', satisfacao.donos],
        ['Promotores (%)', satisfacao.promotores],
        ['Neutros (%)', satisfacao.neutros],
        ['Detratores (%)', satisfacao.detratores],
        ['Nota das visitas (1 a 5)', numeroOuSemBase(satisfacao.notaDasVisitas)],
        ['Nota das entregas (1 a 5)', numeroOuSemBase(satisfacao.notaDasEntregas)],
        ['Notas 1 ou 2', numeroOuSemBase(satisfacao.notasBaixas)],
        ['Filtro das respostas', ROTULO_DO_FILTRO_DAS_RESPOSTAS[filtro]],
      ],
    },
    {
      nome: 'Respostas',
      colunas: [
        { titulo: 'Nota', largura: 8 },
        { titulo: 'Escala', largura: 10 },
        { titulo: 'Título', largura: 36 },
        { titulo: 'Comentário', largura: 60 },
        { titulo: 'Origem', largura: 30 },
      ],
      linhas: respostas.map((resposta) => [
        resposta.nota,
        resposta.escala,
        resposta.titulo,
        resposta.comentario,
        resposta.origem,
      ]),
    },
    abaPorConsultor(satisfacao),
  ];
}
