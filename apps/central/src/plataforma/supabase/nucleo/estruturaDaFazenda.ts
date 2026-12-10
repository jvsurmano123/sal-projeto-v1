import { areaVigenteEmHa } from '@central/dominio';
import type {
  CapatazDaTelaDeCadastro,
  CochoDaTelaDeCadastro,
  CurralDaTelaDeCadastro,
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  PluviometroDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
  SistemaDeTerminacaoDaTelaDeCadastro,
} from '@central/aplicacao';

export type RetiroLido = { readonly id: string; readonly nome: string };

export type PastoLido = {
  readonly id: string;
  readonly retiro_id: string;
  readonly nome: string;
  readonly area_oficial_ha: number | null;
  readonly area_calculada_ha: number | null;
  readonly vale_a_calculada: boolean;
};

export type CurralLido = {
  readonly id: string;
  readonly retiro_id: string;
  readonly nome: string;
  readonly sistema_de_terminacao_id: string | null;
};

export type CochoLido = {
  readonly id: string;
  readonly nome: string;
  readonly pasto_id: string;
  readonly principal: boolean;
};

export type PluviometroLido = { readonly id: string; readonly retiro_id: string; readonly nome: string };
export type SistemaLido = { readonly id: string; readonly nome: string };
export type CapatazLido = { readonly usuario_id: string; readonly retiros: readonly string[] };
export type ForrageiraDoPasto = { readonly pasto_id: string; readonly nome: string };

export type LidoDaEstrutura = {
  readonly fazenda: string | null;
  readonly retiros: readonly RetiroLido[];
  readonly pastos: readonly PastoLido[];
  readonly currais: readonly CurralLido[];
  readonly cochos: readonly CochoLido[];
  readonly pluviometros: readonly PluviometroLido[];
  readonly sistemas: readonly SistemaLido[];
  readonly capatazes: readonly CapatazLido[];
  readonly nomes: ReadonlyMap<string, string>;
  readonly forrageiras: readonly ForrageiraDoPasto[];
  readonly racasAtivas: number;
};

function contarPorLocal(cochos: readonly CochoLido[]): ReadonlyMap<string, number> {
  const contados = new Map<string, number>();
  for (const cocho of cochos) contados.set(cocho.pasto_id, (contados.get(cocho.pasto_id) ?? 0) + 1);
  return contados;
}

function cochosDoRetiro(lido: LidoDaEstrutura, retiroId: string, retiroDoPasto: ReadonlyMap<string, string>): number {
  return lido.cochos.filter((cocho) => retiroDoPasto.get(cocho.pasto_id) === retiroId).length;
}

function capatazesDoRetiro(lido: LidoDaEstrutura, retiroId: string): readonly string[] {
  return lido.capatazes.filter((capataz) => capataz.retiros.includes(retiroId)).map((capataz) => capataz.usuario_id);
}

function nomeDoCapataz(lido: LidoDaEstrutura, retiroId: string): string | null {
  const primeiro = capatazesDoRetiro(lido, retiroId)[0];
  return primeiro === undefined ? null : (lido.nomes.get(primeiro) ?? null);
}

function areaDoPastoDaTela(pasto: PastoLido) {
  const vigente = areaVigenteEmHa({
    areaOficialHa: pasto.area_oficial_ha,
    areaCalculadaHa: pasto.area_calculada_ha,
    valeACalculada: pasto.vale_a_calculada,
  });
  return {
    areaHa: vigente ?? 0,
    areaEstimada: vigente === null ? ('sim' as const) : ('nao' as const),
    areaCalculada: pasto.area_calculada_ha,
    valeACalculada: pasto.vale_a_calculada,
  };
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
    ...areaDoPastoDaTela(pasto),
    capacidadeUa: null,
    capim: lido.forrageiras.find((forrageira) => forrageira.pasto_id === pasto.id)?.nome ?? '—',
    cochos: cochos.get(pasto.id) ?? 0,
  };
}

function retiroDaTela(
  lido: LidoDaEstrutura,
  entrada: {
    readonly retiro: RetiroLido;
    readonly pastosDoRetiro: readonly PastoLido[];
    readonly retiroDoPasto: ReadonlyMap<string, string>;
  },
): RetiroDaTelaDeCadastro {
  const { retiro, pastosDoRetiro, retiroDoPasto } = entrada;
  return {
    id: retiro.id,
    nome: retiro.nome,
    pastos: pastosDoRetiro.length,
    capataz: nomeDoCapataz(lido, retiro.id),
    capatazes: capatazesDoRetiro(lido, retiro.id),
    currais: lido.currais.filter((curral) => curral.retiro_id === retiro.id).length,
    cochos: cochosDoRetiro(lido, retiro.id, retiroDoPasto),
    pluviometros: lido.pluviometros.filter((pluviometro) => pluviometro.retiro_id === retiro.id).length,
  };
}

function curralDaTela(curral: CurralLido): CurralDaTelaDeCadastro {
  return {
    id: curral.id,
    retiroId: curral.retiro_id,
    nome: curral.nome,
    sistemaDeTerminacaoId: curral.sistema_de_terminacao_id,
  };
}

function cochoDaTela(cocho: CochoLido): CochoDaTelaDeCadastro {
  return { id: cocho.id, nome: cocho.nome, pastoId: cocho.pasto_id, principal: cocho.principal };
}

function pluviometroDaTela(pluviometro: PluviometroLido): PluviometroDaTelaDeCadastro {
  return { id: pluviometro.id, retiroId: pluviometro.retiro_id, nome: pluviometro.nome };
}

function sistemaDaTela(sistema: SistemaLido): SistemaDeTerminacaoDaTelaDeCadastro {
  return { id: sistema.id, nome: sistema.nome };
}

function capatazDaTela(lido: LidoDaEstrutura, capataz: CapatazLido): CapatazDaTelaDeCadastro {
  return {
    usuarioId: capataz.usuario_id,
    nome: lido.nomes.get(capataz.usuario_id) ?? 'Capataz',
    retiros: capataz.retiros,
  };
}

export function estruturaDaFazenda(lido: LidoDaEstrutura): DadosDaEstruturaDaTelaDeCadastro {
  const cochos = contarPorLocal(lido.cochos);
  const retiroDoPasto = new Map(lido.pastos.map((pasto) => [pasto.id, pasto.retiro_id]));
  return {
    fazenda: lido.fazenda ?? 'Fazenda sem nome',
    retiros: lido.retiros.map((retiro) =>
      retiroDaTela(lido, {
        retiro,
        pastosDoRetiro: lido.pastos.filter((pasto) => pasto.retiro_id === retiro.id),
        retiroDoPasto,
      }),
    ),
    pastos: lido.pastos.map((pasto) => pastoDaTela(lido, pasto, cochos)),
    currais: lido.currais.map(curralDaTela),
    cochos: lido.cochos.map(cochoDaTela),
    pluviometros: lido.pluviometros.map(pluviometroDaTela),
    sistemasDeTerminacao: lido.sistemas.map(sistemaDaTela),
    capatazes: lido.capatazes.map((capataz) => capatazDaTela(lido, capataz)),
    racas: lido.racasAtivas,
  };
}
