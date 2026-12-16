import { FUSO_UTC, paraDiaDaFazenda, paraInstante, type DiaDaFazenda } from '../../compartilhado/datas.ts';
import type { PrazosDasEntregas } from '../tipos.ts';

export const DIAS_PARA_A_ENTREGA_A_VENCER = 7;

const MESES_NO_ANO = 12;
const MES_DE_JANEIRO = 0;
const DIGITOS_DO_MES = 2;

export type TipoDaEntregaDoMes = 'relatorio' | 'fechamento' | 'pan';

export type FazendaParaEntregasDoMes = {
  readonly fazendaId: string;
  readonly prazos: PrazosDasEntregas;
  readonly inicioDoContrato: DiaDaFazenda | null;
  readonly visitas: ReadonlyArray<{
    readonly visitaId: string;
    readonly consultorId: string;
    readonly dia: DiaDaFazenda;
    readonly entregueEm: DiaDaFazenda | null;
  }>;
  readonly fechamentos: ReadonlyArray<{ readonly mes: string; readonly entregueEm: DiaDaFazenda | null }>;
  readonly pans: ReadonlyArray<{ readonly ano: number; readonly entregueEm: DiaDaFazenda | null }>;
};

export type EntregaDoMes = {
  readonly fazendaId: string;
  readonly tipo: TipoDaEntregaDoMes;
  readonly consultorId: string | null;
  readonly prazo: DiaDaFazenda;
  readonly prevista: boolean;
  readonly vencida: boolean;
  readonly emDia: boolean;
  readonly aVencer: boolean;
};

type Mes = { readonly ano: number; readonly indice: number };

type Obrigacao = Omit<EntregaDoMes, 'prevista' | 'vencida' | 'emDia' | 'aVencer'> & {
  readonly entregueEm: DiaDaFazenda | null;
};

function diaEmUtc(ano: number, indiceDoMes: number, dia: number): DiaDaFazenda {
  return paraDiaDaFazenda(paraInstante(Date.UTC(ano, indiceDoMes, dia)), FUSO_UTC);
}

function mesDe(dia: DiaDaFazenda): Mes {
  const [ano, mes] = dia.split('-').map(Number);
  return { ano: ano ?? 0, indice: (mes ?? 1) - 1 };
}

function somarDias(dia: DiaDaFazenda, dias: number): DiaDaFazenda {
  const [ano, mes, numero] = dia.split('-').map(Number);
  return diaEmUtc(ano ?? 0, (mes ?? 1) - 1, (numero ?? 1) + dias);
}

function mesDistante({ ano, indice }: Mes, quantos: number): Mes {
  const total = ano * MESES_NO_ANO + indice + quantos;
  return { ano: Math.floor(total / MESES_NO_ANO), indice: total % MESES_NO_ANO };
}

function chaveDoMes({ ano, indice }: Mes): string {
  return `${String(ano)}-${String(indice + 1).padStart(DIGITOS_DO_MES, '0')}`;
}

function relatorios(fazenda: FazendaParaEntregasDoMes): ReadonlyArray<Obrigacao> {
  return fazenda.visitas.map((visita) => ({
    fazendaId: fazenda.fazendaId,
    tipo: 'relatorio',
    consultorId: visita.consultorId,
    prazo: somarDias(visita.dia, fazenda.prazos.relatorioDias),
    entregueEm: visita.entregueEm,
  }));
}

function fechamentos(fazenda: FazendaParaEntregasDoMes, hoje: DiaDaFazenda, inicio: DiaDaFazenda) {
  const atual = mesDe(hoje);
  return [mesDistante(atual, -1), atual]
    .filter((mes) => chaveDoMes(mes) >= chaveDoMes(mesDe(inicio)))
    .map((mes): Obrigacao => {
      const seguinte = mesDistante(mes, 1);
      return {
        fazendaId: fazenda.fazendaId,
        tipo: 'fechamento',
        consultorId: null,
        prazo: diaEmUtc(seguinte.ano, seguinte.indice, fazenda.prazos.fechamentoDia),
        entregueEm: fazenda.fechamentos.find(({ mes: chave }) => chave === chaveDoMes(mes))?.entregueEm ?? null,
      };
    });
}

function pans(fazenda: FazendaParaEntregasDoMes, hoje: DiaDaFazenda, inicio: DiaDaFazenda) {
  const { ano } = mesDe(hoje);
  return [ano, ano + 1]
    .map((cada) => ({ cada, prazo: diaEmUtc(cada, MES_DE_JANEIRO, fazenda.prazos.panDia) }))
    .filter(({ prazo }) => inicio <= prazo)
    .map(({ cada, prazo }): Obrigacao => ({
      fazendaId: fazenda.fazendaId,
      tipo: 'pan',
      consultorId: null,
      prazo,
      entregueEm: fazenda.pans.find(({ ano: doPan }) => doPan === cada)?.entregueEm ?? null,
    }));
}

export function entregasDoMes({
  fazendas,
  hoje,
}: {
  readonly fazendas: ReadonlyArray<FazendaParaEntregasDoMes>;
  readonly hoje: DiaDaFazenda;
}): ReadonlyArray<EntregaDoMes> {
  const mesAtual = chaveDoMes(mesDe(hoje));
  const limite = somarDias(hoje, DIAS_PARA_A_ENTREGA_A_VENCER);
  return fazendas
    .flatMap((fazenda) => {
      const inicio = fazenda.inicioDoContrato;
      return inicio === null
        ? relatorios(fazenda)
        : [...relatorios(fazenda), ...fechamentos(fazenda, hoje, inicio), ...pans(fazenda, hoje, inicio)];
    })
    .map(({ entregueEm, ...obrigacao }) => {
      const prevista = chaveDoMes(mesDe(obrigacao.prazo)) === mesAtual;
      return {
        ...obrigacao,
        prevista,
        vencida: prevista && obrigacao.prazo < hoje,
        emDia: prevista && entregueEm !== null && entregueEm <= obrigacao.prazo,
        aVencer: entregueEm === null && obrigacao.prazo >= hoje && obrigacao.prazo <= limite,
      };
    })
    .filter(({ prevista, aVencer }) => prevista || aVencer);
}
