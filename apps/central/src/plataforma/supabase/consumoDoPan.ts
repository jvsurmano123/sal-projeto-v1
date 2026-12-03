export type LinhasDoNucleo = {
  readonly fazendas: ReadonlyArray<{
    readonly id: string;
    readonly cliente_id: string;
    readonly regiao_id: string | null;
  }>;
  readonly documentos: ReadonlyArray<{
    readonly fazenda_id: string;
    readonly ano: number | null;
    readonly versao_publicada_id: string | null;
  }>;
  readonly itens: ReadonlyArray<{
    readonly documento_versao_id: string;
    readonly categoria_id: string;
    readonly mes: number;
    readonly g_cab_dia: number | null;
    readonly suplemento_id: string | null;
  }>;
  readonly rebanho: ReadonlyArray<{
    readonly documento_versao_id: string;
    readonly categoria_id: string;
    readonly mes: number;
    readonly cabecas: number;
  }>;
  readonly suplementos: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
};

export type ConsumoDoPan = {
  readonly fazendaId: string;
  readonly clienteId: string;
  readonly suplementoId: string;
  readonly suplemento: string;
  readonly quilos: ReadonlyArray<number>;
};

export type MesDaJanela = { readonly ano: number; readonly mes: number };

export const MESES_DA_JANELA = 12;
const GRAMAS_POR_QUILO = 1000;

export function mesesDaJanela(hoje: string): ReadonlyArray<MesDaJanela> {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  return Array.from({ length: MESES_DA_JANELA }, (_, passo) => ({
    ano: ano + Math.floor((mes - 1 + passo) / MESES_DA_JANELA),
    mes: ((mes - 1 + passo) % MESES_DA_JANELA) + 1,
  }));
}

function diasNoMes({ ano, mes }: MesDaJanela) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function versaoPublicadaDaFazenda(nucleo: LinhasDoNucleo, fazendaId: string) {
  return (
    nucleo.documentos
      .filter(({ fazenda_id, versao_publicada_id }) => fazenda_id === fazendaId && versao_publicada_id !== null)
      .toSorted((a, b) => (b.ano ?? 0) - (a.ano ?? 0))[0]?.versao_publicada_id ?? null
  );
}

type ItemDoPan = LinhasDoNucleo['itens'][number];
type PlanoDaFazenda = { readonly fazenda: LinhasDoNucleo['fazendas'][number]; readonly versaoId: string };

function quilosDoItem(nucleo: LinhasDoNucleo, item: ItemDoPan, janela: ReadonlyArray<MesDaJanela>) {
  const cabecas =
    nucleo.rebanho.find(
      (linha) =>
        linha.documento_versao_id === item.documento_versao_id &&
        linha.categoria_id === item.categoria_id &&
        linha.mes === item.mes,
    )?.cabecas ?? 0;
  return janela.map((mesDaJanela) =>
    mesDaJanela.mes === item.mes ? ((item.g_cab_dia ?? 0) * cabecas * diasNoMes(mesDaJanela)) / GRAMAS_POR_QUILO : 0,
  );
}

function consumosDaVersao(
  nucleo: LinhasDoNucleo,
  { fazenda, versaoId }: PlanoDaFazenda,
  janela: ReadonlyArray<MesDaJanela>,
): ReadonlyArray<ConsumoDoPan> {
  const porSuplemento = new Map<string, ReadonlyArray<number>>();
  for (const item of nucleo.itens) {
    if (item.documento_versao_id !== versaoId || item.g_cab_dia === null || item.suplemento_id === null) continue;
    const antes = porSuplemento.get(item.suplemento_id) ?? [];
    const doItem = quilosDoItem(nucleo, item, janela);
    porSuplemento.set(
      item.suplemento_id,
      doItem.map((quilos, posicao) => quilos + (antes[posicao] ?? 0)),
    );
  }
  return [...porSuplemento].map(([suplementoId, quilos]) => ({
    fazendaId: fazenda.id,
    clienteId: fazenda.cliente_id,
    suplementoId,
    suplemento: nucleo.suplementos.find(({ id }) => id === suplementoId)?.nome ?? 'Suplemento sem nome',
    quilos,
  }));
}

export function consumosDoPan(nucleo: LinhasDoNucleo, janela: ReadonlyArray<MesDaJanela>): ReadonlyArray<ConsumoDoPan> {
  return nucleo.fazendas.flatMap((fazenda) => {
    const versaoId = versaoPublicadaDaFazenda(nucleo, fazenda.id);
    return versaoId === null ? [] : consumosDaVersao(nucleo, { fazenda, versaoId }, janela);
  });
}
