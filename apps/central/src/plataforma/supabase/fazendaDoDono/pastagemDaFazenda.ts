import type { Relogio } from '@central/aplicacao';
import { falha, type Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { PastagemDaFazenda, PastoDaFazenda } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { mapaBaseOpenStreetMap } from '../../mapa/mapaBaseOpenStreetMap.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerPastosDaFazenda, type LeituraDaPastagem } from '../nucleo/lerPastosDaFazenda.ts';
import { pastosDaTela } from '../nucleo/pastosDaTela.ts';

const FAIXA_DE_ALERTA = 1;
const FAIXA_CRITICA = 1.15;

export type LinhaDoPastoDaPastagem = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number | null;
  readonly areaEfetivaHa: number;
  readonly cabecas: number;
  readonly lotacaoUaHa: number | null;
  readonly suporteUaHa: number;
  readonly vedado: boolean;
  readonly invasoras: number | null;
  readonly poligono: ReadonlyArray<readonly [number, number]>;
};

function lotacaoDoPasto(linha: LinhaDoPastoDaPastagem): PastoDaFazenda['lotacao'] {
  if (linha.vedado) return 'vedado';
  if (linha.lotacaoUaHa === null || linha.suporteUaHa <= 0) return 'sem_base';
  const razao = linha.lotacaoUaHa / linha.suporteUaHa;
  if (razao > FAIXA_CRITICA) return 'danger';
  return razao > FAIXA_DE_ALERTA ? 'warning' : 'ok';
}

export function pastagemDaFazenda(linhas: ReadonlyArray<LinhaDoPastoDaPastagem>): PastagemDaFazenda {
  const areaTotal = linhas.reduce((soma, linha) => soma + (linha.areaHa ?? 0), 0);
  const areaEfetiva = linhas.reduce((soma, linha) => soma + linha.areaEfetivaHa, 0);
  return {
    eficienciaPercentual: areaTotal === 0 ? 0 : Math.round((areaEfetiva / areaTotal) * 100),
    mapaBase: mapaBaseOpenStreetMap(),
    pastos: linhas.map((linha) => ({
      id: linha.id,
      nome: linha.nome,
      retiro: linha.retiro,
      areaHa: linha.areaHa,
      cabecas: linha.cabecas,
      lotacao: lotacaoDoPasto(linha),
      invasoras: linha.invasoras,
      poligono: linha.poligono,
    })),
  };
}

function infestacaoDoPasto(
  avaliacoes: ReadonlyArray<{
    readonly pastoId: string;
    readonly dia_fato: string;
    readonly infestacao: number | undefined;
  }>,
  pastoId: string,
): number | null {
  const ultima = avaliacoes
    .filter((avaliacao) => avaliacao.pastoId === pastoId)
    .toSorted((a, b) => b.dia_fato.localeCompare(a.dia_fato))[0];
  return ultima?.infestacao ?? null;
}

type ResumoDoPasto = {
  readonly areaEfetivaHa: number;
  readonly cabecas: number;
  readonly lotacaoUaHa: number | null;
  readonly suporteUaHa: number;
  readonly poligono: ReadonlyArray<readonly [number, number]>;
};

const SEM_RESUMO: ResumoDoPasto = {
  areaEfetivaHa: 0,
  cabecas: 0,
  lotacaoUaHa: null,
  suporteUaHa: 0,
  poligono: [],
};

function resumoDoPasto(pasto: ReturnType<typeof pastosDaTela>[number] | undefined): ResumoDoPasto {
  if (pasto === undefined) return SEM_RESUMO;
  return {
    areaEfetivaHa: pasto.areaEfetivaHa,
    cabecas: pasto.cabecas,
    lotacaoUaHa: pasto.lotacaoUaHa,
    suporteUaHa: pasto.suporteUaHa,
    poligono: pasto.poligono,
  };
}

function linhaDoPasto(
  linha: LeituraDaPastagem['pastos'][number],
  daTela: ReadonlyMap<string, ReturnType<typeof pastosDaTela>[number]>,
  leitura: LeituraDaPastagem,
): LinhaDoPastoDaPastagem {
  const pasto = resumoDoPasto(daTela.get(linha.id));
  return {
    id: linha.id,
    nome: linha.nome,
    retiro: linha.retiro?.nome ?? 'Sem retiro',
    areaHa: linha.area_oficial_ha,
    areaEfetivaHa: pasto.areaEfetivaHa,
    cabecas: pasto.cabecas,
    lotacaoUaHa: pasto.lotacaoUaHa,
    suporteUaHa: pasto.suporteUaHa,
    vedado: leitura.vedacoes.some((vedacao) => vedacao.pasto_id === linha.id && vedacao.fim >= leitura.hojeIso),
    invasoras: infestacaoDoPasto(leitura.avaliacoes, linha.id),
    poligono: pasto.poligono,
  };
}

export function criarLeitorDaPastagemDaFazenda(cliente: ClienteSupabase, relogio: Relogio) {
  return async (fazendaId: string): Promise<Resultado<PastagemDaFazenda, ErroDeExemplo>> => {
    const leitura = await lerPastosDaFazenda({ cliente, relogio }, fazendaId);
    if (!leitura.ok) return falha(leitura.erro);
    const daTela = new Map(pastosDaTela(leitura.valor).map((pasto) => [pasto.id, pasto]));
    return {
      ok: true,
      valor: pastagemDaFazenda(leitura.valor.pastos.map((linha) => linhaDoPasto(linha, daTela, leitura.valor))),
    };
  };
}
