import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import { percentualDaCarga } from './BarraDeCarga.tsx';
import { numeroOuSemBase, SEM_BASE } from './celulasDaPlanilha.ts';
import { filtrarEquipe, type FiltroDaEquipe } from './colunasDaEquipe.tsx';
import { cargaConhecida } from './SemBase.tsx';
import type { ConsultorDaEquipe, EquipeDeExemplo, SituacaoDaCarga } from '../tipos.ts';

const SITUACAO: Readonly<Record<SituacaoDaCarga, string>> = {
  sobrecarga: 'Sobrecarga',
  critico: 'Crítico',
  na_meta: 'Na meta',
  troca_temporaria: 'Troca temporária',
  sem_base: 'Sem base',
};

export const ROTULO_DO_FILTRO_DA_EQUIPE: Readonly<Record<FiltroDaEquipe, string>> = {
  todos: 'Todos',
  acima: 'Acima da capacidade',
  vermelho: 'Com cliente no vermelho',
  atrasadas: 'Visitas atrasadas',
};

function cargaEmPercentual(consultor: ConsultorDaEquipe) {
  const carga = cargaConhecida(consultor.horas, consultor.capacidade);
  return carga === null ? SEM_BASE : percentualDaCarga(carga.horas, carga.capacidade);
}

export function abasDaPlanilhaDaEquipe(equipe: EquipeDeExemplo, filtro: FiltroDaEquipe): ReadonlyArray<AbaDaPlanilha> {
  const consultores = filtrarEquipe(equipe.consultores, filtro);
  return [
    {
      nome: 'Equipe',
      colunas: [
        { titulo: 'Consultor', largura: 26 },
        { titulo: 'Detalhe', largura: 28 },
        { titulo: 'Visitas feitas', largura: 14 },
        { titulo: 'Visitas contratadas', largura: 18 },
        { titulo: 'Entregas em dia', largura: 16 },
        { titulo: 'Entregas previstas', largura: 18 },
        { titulo: 'Entregas vencidas', largura: 18 },
        { titulo: 'Alertas', largura: 10 },
        { titulo: 'Clientes no vermelho', largura: 18 },
        { titulo: 'Horas no mês', largura: 14 },
        { titulo: 'Capacidade-alvo (h)', largura: 18 },
        { titulo: 'Carga (%)', largura: 12 },
        { titulo: 'Situação', largura: 18 },
      ],
      linhas: consultores.map((consultor) => [
        consultor.nome,
        consultor.detalhe,
        consultor.visitasFeitas,
        numeroOuSemBase(consultor.visitasContratadas),
        numeroOuSemBase(consultor.entregasEmDia),
        numeroOuSemBase(consultor.entregasPrevistas),
        numeroOuSemBase(consultor.entregasVencidas),
        numeroOuSemBase(consultor.alertas),
        numeroOuSemBase(consultor.clientesNoVermelho),
        numeroOuSemBase(consultor.horas),
        numeroOuSemBase(consultor.capacidade),
        cargaEmPercentual(consultor),
        SITUACAO[consultor.situacao],
      ]),
    },
    {
      nome: 'Filtro',
      colunas: [
        { titulo: 'Item', largura: 24 },
        { titulo: 'Valor', largura: 36 },
      ],
      linhas: [
        ['Região', equipe.regiao],
        ['Período', equipe.periodo],
        ['Filtro aplicado', ROTULO_DO_FILTRO_DA_EQUIPE[filtro]],
        ['Consultores exportados', consultores.length],
      ],
    },
  ];
}
