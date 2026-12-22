import {
  acaoNoRelatorio,
  acoesCombinadas,
  acoesDesdeAUltima,
  nomeDaPessoa,
  porEstadoEPrazo,
  temVisitaAnterior,
  type AcaoDaFazenda,
  type AcaoNoRelatorio,
  type NomeDaPessoa,
  type VisitaAnterior,
  type VisitaEntregue,
} from './acoesDoRelatorio.ts';
import { fotosNoCelular, podeIrNoRelatorio } from './fotosDoRelatorio.ts';
import { itensDoRelatorio, type FontesDosItens, type ItemNoRelatorio } from './itensDoRelatorio.ts';
import { marcaDoTexto } from './marcaDoConteudo.ts';
import type { RelatorioDaVisita } from './relatorioDaVisitaGuardado.ts';
import { respostaDoItem, roteiroAMostrar, type ItemDoRoteiro } from './roteiroDaVisita.ts';
import type { Visita } from './visita.ts';

export type FontesDoRelatorio = Omit<FontesDosItens, 'visita' | 'guardado'> & {
  readonly visita: Visita;
  readonly guardado: RelatorioDaVisita | null;
  readonly acoes: ReadonlyArray<AcaoDaFazenda>;
  readonly nomes: ReadonlyArray<NomeDaPessoa>;
  readonly ultimaEntregue: VisitaEntregue | null;
  readonly anterior: VisitaAnterior | null;
  readonly hoje: string;
};

export type SituacaoDoResumo = 'vazio' | 'so_as_observacoes' | 'escrito';

export type RelatorioMontado = {
  readonly visitaId: string;
  readonly fazendaId: string;
  readonly dia: string;
  readonly objetivo: string;
  readonly consultor: string;
  readonly resumo: { readonly texto: string; readonly situacao: SituacaoDoResumo };
  readonly vimos: ReadonlyArray<ItemNoRelatorio>;
  readonly combinamos: ReadonlyArray<AcaoNoRelatorio>;
  readonly desdeAUltima: ReadonlyArray<AcaoNoRelatorio>;
  readonly temVisitaAnterior: boolean;
  readonly fotosQueVao: number;
  readonly fotosNoCelular: number;
  readonly marca: string;
};

export type RelatorioParaOCliente = Pick<
  RelatorioMontado,
  'visitaId' | 'fazendaId' | 'dia' | 'objetivo' | 'consultor' | 'combinamos' | 'desdeAUltima' | 'temVisitaAnterior'
> & {
  readonly resumo: string;
  readonly vimos: ReadonlyArray<ItemNoRelatorio>;
  readonly semProblema: ReadonlyArray<ItemNoRelatorio>;
};

export const TITULOS_DO_RELATORIO = {
  resumo: 'Resumo para o cliente',
  vimos: 'O que vimos',
  semProblema: 'Sem problema',
  combinamos: 'O que combinamos',
  desdeAUltima: 'Desde a última visita',
} as const;

function linhasEscritas(texto: string): ReadonlyArray<string> {
  return texto
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha !== '');
}

export function situacaoDoResumo(resumo: string, observacoes: string): SituacaoDoResumo {
  const escritas = linhasEscritas(resumo);
  if (escritas.length === 0) return 'vazio';
  const observadas = new Set(linhasEscritas(observacoes));
  return escritas.every((linha) => observadas.has(linha)) ? 'so_as_observacoes' : 'escrito';
}

function respostaParaAMarca(item: ItemDoRoteiro): ReadonlyArray<unknown> {
  const resposta = respostaDoItem(item);
  const medidas = (resposta?.medidas ?? []).map(({ pastoId, valor }) => `${pastoId ?? ''}=${String(valor)}`).toSorted();
  return [
    resposta === null ? 'escritorio' : 'item',
    resposta?.itemId ?? item.item,
    item.resposta,
    item.observacao,
    medidas,
  ];
}

export function marcaDoConteudo({
  visita,
  fotos,
  acoes,
}: Pick<FontesDoRelatorio, 'visita' | 'fotos' | 'acoes'>): string {
  const respostas = roteiroAMostrar(visita.roteiro).map((item) => JSON.stringify(respostaParaAMarca(item)));
  const idsDasFotos = fotos.filter(podeIrNoRelatorio).map(({ id }) => id);
  const idsDasAcoes = acoesCombinadas(acoes, visita.id).map(({ id }) => id);
  const partes = [
    respostas.toSorted(),
    idsDasFotos.toSorted(),
    idsDasAcoes.toSorted(),
    linhasEscritas(visita.relatorio),
  ];
  return marcaDoTexto(JSON.stringify(partes));
}

export function montarRelatorio(fontes: FontesDoRelatorio): RelatorioMontado {
  const { visita, guardado, acoes, nomes, ultimaEntregue, anterior } = fontes;
  const vimos = itensDoRelatorio(fontes);
  const texto = guardado?.resumo ?? visita.relatorio;
  return {
    visitaId: visita.id,
    fazendaId: visita.fazendaId,
    dia: visita.dia,
    objetivo: visita.objetivo,
    consultor: nomeDaPessoa(visita.consultorId, nomes),
    resumo: { texto, situacao: situacaoDoResumo(texto, visita.relatorio) },
    vimos,
    combinamos: acoesCombinadas(acoes, visita.id).map((acao) => acaoNoRelatorio(acao, fontes)),
    desdeAUltima: acoesDesdeAUltima({ acoes, visita, ultimaEntregue, anterior })
      .map((acao) => acaoNoRelatorio(acao, fontes))
      .toSorted(porEstadoEPrazo),
    temVisitaAnterior: temVisitaAnterior({ ultimaEntregue, anterior }),
    fotosQueVao: vimos.flatMap(({ fotos }) => fotos).filter(({ vai }) => vai).length,
    fotosNoCelular: fotosNoCelular(visita.roteiro, fontes.fotos),
    marca: marcaDoConteudo(fontes),
  };
}

export function relatorioParaOCliente(montado: RelatorioMontado): RelatorioParaOCliente {
  const itens = montado.vimos.map((item) => ({ ...item, fotos: item.fotos.filter(({ vai }) => vai) }));
  return {
    visitaId: montado.visitaId,
    fazendaId: montado.fazendaId,
    dia: montado.dia,
    objetivo: montado.objetivo,
    consultor: montado.consultor,
    resumo: montado.resumo.texto.trim(),
    vimos: itens.filter(({ naLinhaSemProblema }) => !naLinhaSemProblema),
    semProblema: itens.filter(({ naLinhaSemProblema }) => naLinhaSemProblema),
    combinamos: montado.combinamos,
    desdeAUltima: montado.desdeAUltima,
    temVisitaAnterior: montado.temVisitaAnterior,
  };
}
