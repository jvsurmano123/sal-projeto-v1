import {
  somarCabecas,
  vedacaoNoDia,
  type Cabecas,
  type DiaDaFazenda,
  type Hectares,
  type ParametrosDaForrageira,
  type ParametrosDeManejo,
  type Vedacao,
} from '@central/dominio';
import type { LoteAtivo } from '../rebanho/portas.ts';
import type { AvisoDaConsulta } from './avisosDaLotacao.ts';
import type {
  LotacaoConsultada,
  LotacaoDoPastoConsultada,
  LotacaoDoRetiro,
  ReferenciaDaConsulta,
} from './lotacaoConsultada.ts';
import type {
  CochosDoPasto,
  NomeNaPastagem,
  PadroesVigentes,
  ParametrosDoPastoNaFazenda,
  PastoDaFazenda,
  VedacaoNaLotacao,
} from './portas.ts';

export type LoteNoPasto = { readonly loteId: string; readonly nome: string; readonly cabecas: Cabecas };

export type PastoDaLista = {
  readonly pastoId: string;
  readonly nome: string;
  readonly retiroId: string;
  readonly areaFormada: Hectares;
  readonly areaOficial: Hectares | null;
  readonly areaCalculada: Hectares | null;
  readonly origemDaArea: 'oficial' | 'calculada';
  readonly cadastro: ParametrosDoPastoNaFazenda | undefined;
  readonly forrageira: NomeNaPastagem | undefined;
  readonly lotes: ReadonlyArray<LoteNoPasto>;
  readonly lotacao: LotacaoDoPastoConsultada;
  readonly vedacoes: ReadonlyArray<Vedacao>;
  readonly vedadoAte: DiaDaFazenda | undefined;
  readonly cochos: number;
};

export type RetiroDaLista = {
  readonly retiroId: string;
  readonly nome: string;
  readonly pastos: ReadonlyArray<PastoDaLista>;
  readonly lotacao: LotacaoDoRetiro['lotacao'];
};

export type ForrageiraDoPadrao = {
  readonly forrageiraId: string;
  readonly nome: string;
  readonly parametros: ParametrosDaForrageira;
};

export type PadraoDaPastagem = {
  readonly forrageiras: ReadonlyArray<ForrageiraDoPadrao>;
  readonly manejo: ParametrosDeManejo;
};

export type LoteEmPastoDesconhecido = LoteNoPasto & { readonly pastoId: string };

export type PastosDaFazenda = {
  readonly referencia: ReferenciaDaConsulta;
  readonly retiros: ReadonlyArray<RetiroDaLista>;
  readonly avisos: ReadonlyArray<AvisoDaConsulta>;
  readonly lotesEmPastoDesconhecido: ReadonlyArray<LoteEmPastoDesconhecido>;
  readonly pastosSemParametros: number;
  readonly padrao: PadraoDaPastagem;
};

export type CadastroLido = {
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
  readonly parametros: ReadonlyArray<ParametrosDoPastoNaFazenda>;
  readonly vedacoes: ReadonlyArray<VedacaoNaLotacao>;
  readonly retiros: ReadonlyArray<NomeNaPastagem>;
  readonly forrageiras: ReadonlyArray<NomeNaPastagem>;
  readonly lotes: ReadonlyArray<LoteAtivo>;
  readonly cochos: ReadonlyArray<CochosDoPasto>;
};

export type PartesDosPastos = {
  readonly lotacao: LotacaoConsultada;
  readonly cadastro: CadastroLido;
  readonly padroes: PadroesVigentes;
  readonly manejo: ParametrosDeManejo;
};

export function montarPastosDaFazenda(partes: PartesDosPastos): PastosDaFazenda {
  const { lotacao, cadastro } = partes;
  const pastos = cadastro.pastos.map((pasto) => pastoDaLista(pasto, partes));
  return {
    referencia: lotacao.referencia,
    retiros: lotacao.retiros.map(({ retiroId, lotacao: doRetiro }) => ({
      retiroId,
      nome: nomeDe(cadastro.retiros, retiroId) ?? retiroId,
      pastos: pastos.filter((pasto) => pasto.retiroId === retiroId),
      lotacao: doRetiro,
    })),
    avisos: lotacao.avisos,
    lotesEmPastoDesconhecido: lotesEmPastoDesconhecido(lotacao.avisos, cadastro.lotes),
    pastosSemParametros: lotacao.pastosSemParametros,
    padrao: { forrageiras: forrageirasDoPadrao(partes), manejo: partes.manejo },
  };
}

function pastoDaLista(pasto: PastoDaFazenda, { lotacao, cadastro }: PartesDosPastos): PastoDaLista {
  const { pastoId } = pasto;
  const parametros = cadastro.parametros.find((candidato) => candidato.pastoId === pastoId);
  const vedacoes = cadastro.vedacoes.filter((vedada) => vedada.pastoId === pastoId).map(({ vedacao }) => vedacao);
  const consultada = lotacao.pastos.find((candidato) => candidato.pastoId === pastoId);
  return {
    ...pasto,
    ...areasDoPasto(pasto),
    cadastro: parametros,
    forrageira: parametros === undefined ? undefined : nomeNaPastagem(cadastro.forrageiras, parametros.forrageiraId),
    lotes: lotesNoPasto(pastoId, cadastro.lotes),
    lotacao: consultada ?? {
      situacao: 'sem_parametros',
      pastoId,
      nome: pasto.nome,
      retiroId: pasto.retiroId,
      cabecas: 0,
    },
    vedacoes,
    vedadoAte: vedacaoNoDia(vedacoes, lotacao.referencia.dia)?.fim,
    cochos: cadastro.cochos.find((candidato) => candidato.pastoId === pastoId)?.cochos ?? 0,
  };
}

function areasDoPasto(pasto: PastoDaFazenda): Pick<PastoDaLista, 'areaOficial' | 'areaCalculada' | 'origemDaArea'> {
  return {
    areaOficial: pasto.areaOficial ?? null,
    areaCalculada: pasto.areaCalculada ?? null,
    origemDaArea: pasto.origemDaArea ?? 'oficial',
  };
}

function lotesNoPasto(pastoId: string, lotes: ReadonlyArray<LoteAtivo>): ReadonlyArray<LoteNoPasto> {
  return lotes.flatMap((lote) =>
    lote.local.tipo === 'pasto' && lote.local.pastoId === pastoId
      ? [{ loteId: lote.loteId, nome: lote.nome, cabecas: somarCabecas(lote.composicao) }]
      : [],
  );
}

function lotesEmPastoDesconhecido(
  avisos: ReadonlyArray<AvisoDaConsulta>,
  lotes: ReadonlyArray<LoteAtivo>,
): ReadonlyArray<LoteEmPastoDesconhecido> {
  return avisos.flatMap((aviso) => {
    if (aviso.codigo !== 'lote_em_pasto_desconhecido') return [];
    const lote = lotes.find(({ loteId }) => loteId === aviso.loteId);
    return lote === undefined
      ? []
      : [{ loteId: lote.loteId, nome: lote.nome, cabecas: somarCabecas(lote.composicao), pastoId: aviso.pastoId }];
  });
}

function forrageirasDoPadrao({ padroes, cadastro }: PartesDosPastos): ReadonlyArray<ForrageiraDoPadrao> {
  return [...padroes.forrageiras.parametros].map(([forrageiraId, parametros]) => ({
    forrageiraId,
    nome: nomeDe(cadastro.forrageiras, forrageiraId) ?? forrageiraId,
    parametros,
  }));
}

function nomeNaPastagem(nomes: ReadonlyArray<NomeNaPastagem>, id: string): NomeNaPastagem {
  return { id, nome: nomeDe(nomes, id) ?? id };
}

function nomeDe(nomes: ReadonlyArray<NomeNaPastagem>, id: string): string | undefined {
  return nomes.find((candidato) => candidato.id === id)?.nome;
}
