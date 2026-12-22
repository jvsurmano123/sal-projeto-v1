import {
  estadoDaAcaoNoRelatorio,
  type AcaoDoPlano,
  type EntregaDaVisita,
  type RelatorioCongelado,
} from '@central/dominio';
import type {
  AcaoCombinada,
  UltimaVisitaDaFazenda,
} from '../../../funcionalidades/fazenda-do-dono/tiposDaUltimaVisita.ts';
import { textoDaEntrega, ultimasEntregasDasVisitas } from '../nucleo/entregasDasVisitas.ts';
import { nomeDe, type LinhasDasEntregas } from './entregasDaFazenda.ts';
import { diaCurto, diaNoFuso } from './formatos.ts';

export type AcaoAtual = { readonly id: string; readonly prazo: string; readonly situacao: string };

type Situacoes = { readonly acoes: ReadonlyArray<AcaoAtual>; readonly hoje: string };

const SITUACOES_NO_RELATORIO: ReadonlyArray<AcaoDoPlano['situacao']> = ['aberta', 'feita', 'validada'];

function situacaoAtual(acao: AcaoAtual | undefined, hoje: string): AcaoCombinada['situacao'] {
  if (acao === undefined) return null;
  if (acao.situacao === 'cancelada') return 'cancelada';
  const situacao = SITUACOES_NO_RELATORIO.find((conhecida) => conhecida === acao.situacao);
  return situacao === undefined ? null : estadoDaAcaoNoRelatorio({ situacao, prazo: acao.prazo }, hoje);
}

function combinadas(
  combinamos: RelatorioCongelado['combinamos'],
  { acoes, hoje }: Situacoes,
): ReadonlyArray<AcaoCombinada> {
  return combinamos.map(({ id, titulo, responsavel, prazo }) => {
    const atual = acoes.find((acao) => acao.id === id);
    return {
      id,
      titulo,
      responsavel,
      prazo: diaCurto(atual?.prazo ?? prazo),
      situacao: situacaoAtual(atual, hoje),
    };
  });
}

function diaDaVisita({ relatorio, entregueEm }: EntregaDaVisita, fuso: string): string {
  return relatorio?.dia ?? diaNoFuso(entregueEm, fuso);
}

function visitaMaisRecente(linhas: LinhasDasEntregas): EntregaDaVisita | undefined {
  return [...ultimasEntregasDasVisitas(linhas).values()].toSorted(
    (uma, outra) =>
      diaDaVisita(outra, linhas.fuso).localeCompare(diaDaVisita(uma, linhas.fuso)) ||
      Date.parse(outra.entregueEm) - Date.parse(uma.entregueEm),
  )[0];
}

function quemEntregou({ entregas, nomes }: LinhasDasEntregas, entregaId: string): string {
  return nomeDe(nomes, entregas.find(({ id }) => id === entregaId)?.entregue_por ?? '');
}

export function ultimaVisitaDaFazenda(linhas: LinhasDasEntregas, situacoes: Situacoes): UltimaVisitaDaFazenda | null {
  const entrega = visitaMaisRecente(linhas);
  if (entrega === undefined) return null;
  const { entregaId, versao, caminho, relatorio } = entrega;
  const dia = diaCurto(diaDaVisita(entrega, linhas.fuso));
  const comum = { entregaId, versao, arquivo: caminho, entregue: textoDaEntrega(entrega, linhas.fuso) };
  if (relatorio === null) {
    return { ...comum, quando: `entregue em ${dia}`, consultor: quemEntregou(linhas, entregaId), relatorio };
  }
  const combinamos = combinadas(relatorio.combinamos, situacoes);
  return { ...comum, quando: dia, consultor: relatorio.consultor, relatorio: { resumo: relatorio.resumo, combinamos } };
}
