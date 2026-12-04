import type {
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
} from '@central/aplicacao';

export type RetiroLido = { readonly id: string; readonly nome: string };

export type PastoLido = {
  readonly id: string;
  readonly retiro_id: string;
  readonly nome: string;
  readonly area_oficial_ha: number | null;
};

export type CochoLido = { readonly pasto_id: string };
export type PluviometroLido = { readonly retiro_id: string };
export type CapatazLido = { readonly usuario_id: string; readonly retiros: readonly string[] };
export type ForrageiraDoPasto = { readonly pasto_id: string; readonly nome: string };

export type LidoDaEstrutura = {
  readonly fazenda: string | null;
  readonly retiros: readonly RetiroLido[];
  readonly pastos: readonly PastoLido[];
  readonly cochos: readonly CochoLido[];
  readonly pluviometros: readonly PluviometroLido[];
  readonly capatazes: readonly CapatazLido[];
  readonly nomes: ReadonlyMap<string, string>;
  readonly forrageiras: readonly ForrageiraDoPasto[];
  readonly racasAtivas: number;
};

function contarPorPasto(linhas: readonly CochoLido[]): ReadonlyMap<string, number> {
  const contados = new Map<string, number>();
  for (const linha of linhas) contados.set(linha.pasto_id, (contados.get(linha.pasto_id) ?? 0) + 1);
  return contados;
}

function capatazDo(lido: LidoDaEstrutura, retiroId: string): string | null {
  const capataz = lido.capatazes.find((linha) => linha.retiros.includes(retiroId));
  return capataz === undefined ? null : (lido.nomes.get(capataz.usuario_id) ?? null);
}

function pastoDaTela(
  lido: LidoDaEstrutura,
  pasto: PastoLido,
  cochos: ReadonlyMap<string, number>,
): PastoDaTelaDeCadastro {
  return {
    id: pasto.id,
    retiroId: pasto.retiro_id,
    nome: pasto.nome,
    areaHa: pasto.area_oficial_ha ?? 0,
    areaEstimada: pasto.area_oficial_ha === null ? 'sim' : 'nao',
    capacidadeUa: null,
    capim: lido.forrageiras.find((forrageira) => forrageira.pasto_id === pasto.id)?.nome ?? '—',
    cochos: cochos.get(pasto.id) ?? 0,
  };
}

function retiroDaTela(
  lido: LidoDaEstrutura,
  retiro: RetiroLido,
  pastosDoRetiro: readonly PastoLido[],
): RetiroDaTelaDeCadastro {
  const cochos = contarPorPasto(lido.cochos);
  return {
    id: retiro.id,
    nome: retiro.nome,
    pastos: pastosDoRetiro.length,
    capataz: capatazDo(lido, retiro.id),
    currais: 0,
    cochos: pastosDoRetiro.reduce((soma, pasto) => soma + (cochos.get(pasto.id) ?? 0), 0),
    pluviometros: lido.pluviometros.filter((pluviometro) => pluviometro.retiro_id === retiro.id).length,
  };
}

export function estruturaDaFazenda(lido: LidoDaEstrutura): DadosDaEstruturaDaTelaDeCadastro {
  const cochos = contarPorPasto(lido.cochos);
  return {
    fazenda: lido.fazenda ?? 'Fazenda sem nome',
    retiros: lido.retiros.map((retiro) =>
      retiroDaTela(
        lido,
        retiro,
        lido.pastos.filter((pasto) => pasto.retiro_id === retiro.id),
      ),
    ),
    pastos: lido.pastos.map((pasto) => pastoDaTela(lido, pasto, cochos)),
    sistemasDeTerminacao: 0,
    racas: lido.racasAtivas,
  };
}
