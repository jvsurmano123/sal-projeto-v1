import { contarDiasEntre } from '../compartilhado/datas.ts';
import { marcar } from '../compartilhado/marca.ts';
import { eventosValidos } from './consultasDaRotina.ts';
import type { CochoDoCampo, LoteDoCampo, PacoteDoCampo, SuplementoDoCampo } from './pacoteDoCampo.ts';

export const INTERVALO_PADRAO_DA_ROTA = 1;

export type InstrucaoDoCocho =
  | {
      readonly tipo: 'sacos';
      readonly sacos: number;
      readonly quilos: number;
      readonly dias: number;
      readonly gCabDia: number;
    }
  | { readonly tipo: 'sem_plano' }
  | { readonly tipo: 'sem_peso_do_saco' };

export type ParadaDaRota = {
  readonly cocho: CochoDoCampo;
  readonly lote: LoteDoCampo;
  readonly suplemento: SuplementoDoCampo;
  readonly cabecas: number;
  readonly instrucao: InstrucaoDoCocho;
  readonly lancamentoId: string | null;
  readonly sacosLancados: number | null;
};

const FIM_DO_ANO = 5;
const FIM_DO_MES = 7;
const GRAMAS_POR_QUILO = 1000;

function diasDesdeAUltima(pacote: PacoteDoCampo, cochoId: string, hoje: string): number {
  const ultima = eventosValidos(pacote, 'distribuicao')
    .filter(({ payload, diaFato }) => payload['cochoId'] === cochoId && diaFato < hoje)
    .map(({ diaFato }) => diaFato)
    .sort()
    .at(-1);
  if (ultima === undefined) return INTERVALO_PADRAO_DA_ROTA;
  return contarDiasEntre(marcar<string, 'DiaDaFazenda'>(ultima), marcar<string, 'DiaDaFazenda'>(hoje));
}

function instrucaoDaParada(
  pacote: PacoteDoCampo,
  parada: { readonly lote: LoteDoCampo; readonly suplemento: SuplementoDoCampo; readonly cochoId: string },
  hoje: string,
): InstrucaoDoCocho {
  const mes = Number(hoje.slice(FIM_DO_ANO, FIM_DO_MES));
  const dias = diasDesdeAUltima(pacote, parada.cochoId, hoje);
  const planejadas = parada.lote.composicao.flatMap((linha) => {
    const celula = pacote.pan.find(
      (item) =>
        item.categoriaId === linha.categoriaId && item.mes === mes && item.suplementoId === parada.suplemento.id,
    );
    const porCabeca = celula?.gCabDia ?? 0;
    return porCabeca > 0 ? [{ cabecas: linha.cabecas, gramasPorDia: linha.cabecas * porCabeca }] : [];
  });
  const gramasPorDia = planejadas.reduce((soma, { gramasPorDia: g }) => soma + g, 0);
  const cabecas = planejadas.reduce((soma, linha) => soma + linha.cabecas, 0);
  const gramas = gramasPorDia * dias;
  if (gramas === 0) return { tipo: 'sem_plano' };
  if (parada.suplemento.pesoDoSacoKg === null) return { tipo: 'sem_peso_do_saco' };
  const sacos = Math.ceil(gramas / (parada.suplemento.pesoDoSacoKg * GRAMAS_POR_QUILO));
  const gCabDia = Math.round(gramasPorDia / Math.max(cabecas, 1));
  return { tipo: 'sacos', sacos, quilos: gramas / GRAMAS_POR_QUILO, dias, gCabDia };
}

type LigacaoDaRota = PacoteDoCampo['cochosDosLotes'][number];

function composicaoAtendida(lote: LoteDoCampo, { categorias }: LigacaoDaRota) {
  return categorias.length === 0
    ? lote.composicao
    : lote.composicao.filter(({ categoriaId }) => categorias.includes(categoriaId));
}

function lancadaHoje(pacote: PacoteDoCampo, { cochoId, loteId }: LigacaoDaRota, hoje: string) {
  const feita = eventosValidos(pacote, 'distribuicao').find(
    ({ payload, diaFato }) => diaFato === hoje && payload['cochoId'] === cochoId && payload['loteId'] === loteId,
  );
  const sacos = feita?.payload['sacos'];
  return { lancamentoId: feita?.id ?? null, sacosLancados: typeof sacos === 'number' ? sacos : null };
}

function paradaDaLigacao(pacote: PacoteDoCampo, ligacao: LigacaoDaRota, hoje: string): ReadonlyArray<ParadaDaRota> {
  const cocho = pacote.cochos.find(({ id }) => id === ligacao.cochoId);
  const lote = pacote.lotes.find(({ id, ativo }) => id === ligacao.loteId && ativo);
  const suplemento = pacote.suplementos.find(({ id }) => id === ligacao.suplementoId);
  if (cocho === undefined || lote === undefined || suplemento === undefined) return [];
  const composicao = composicaoAtendida(lote, ligacao);
  return [
    {
      cocho,
      lote,
      suplemento,
      cabecas: composicao.reduce((soma, { cabecas }) => soma + cabecas, 0),
      instrucao: instrucaoDaParada(pacote, { lote: { ...lote, composicao }, suplemento, cochoId: cocho.id }, hoje),
      ...lancadaHoje(pacote, ligacao, hoje),
    },
  ];
}

export function rotaDoCampo(pacote: PacoteDoCampo, retiroId: string, hoje: string): ReadonlyArray<ParadaDaRota> {
  const pastosDoRetiro = pacote.pastos.filter((pasto) => pasto.retiroId === retiroId).map(({ id }) => id);
  return pacote.cochosDosLotes
    .flatMap((ligacao) => paradaDaLigacao(pacote, ligacao, hoje))
    .filter(({ cocho }) => pastosDoRetiro.includes(cocho.pastoId));
}

export type SugestaoDeCategoria = {
  readonly lote: LoteDoCampo;
  readonly composicaoId: string;
  readonly deId: string;
  readonly paraId: string;
  readonly cabecas: number;
  readonly idadeEmMeses: number;
};

const MESES_DO_ANO = 12;

export function idadeEmMeses(era: string, hoje: string): number {
  const anos = Number(hoje.slice(0, FIM_DO_ANO - 1)) - Number(era.slice(0, FIM_DO_ANO - 1));
  return anos * MESES_DO_ANO + Number(hoje.slice(FIM_DO_ANO, FIM_DO_MES)) - Number(era.slice(FIM_DO_ANO, FIM_DO_MES));
}

export function sugestoesDeCategoria(pacote: PacoteDoCampo, hoje: string): ReadonlyArray<SugestaoDeCategoria> {
  return pacote.lotes
    .filter(({ ativo }) => ativo)
    .flatMap((lote) =>
      lote.composicao.flatMap((linha) => {
        const idade = idadeEmMeses(linha.era, hoje);
        const atual = pacote.categorias.find(({ id }) => id === linha.categoriaId);
        if (linha.cabecas === 0 || atual?.idadeMaxima == null || idade < atual.idadeMaxima) return [];
        const limite = atual.idadeMaxima;
        const proxima = pacote.categorias.find(
          ({ sexo, idadeMinima, codigo }) =>
            sexo === linha.sexo && idadeMinima === limite && codigo !== 'tourinho' && codigo !== 'touro',
        );
        if (proxima === undefined) return [];
        return [
          {
            lote,
            composicaoId: linha.id,
            deId: atual.id,
            paraId: proxima.id,
            cabecas: linha.cabecas,
            idadeEmMeses: idade,
          },
        ];
      }),
    );
}
