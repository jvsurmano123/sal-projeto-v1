import {
  AREAS_DA_SAUDE,
  criarDiaDaFazenda,
  diasParaARenovacao,
  piorEstadoDaArea,
  piorFaixaDaSaude,
  tomDaRenovacao,
  type AreasDaSaude,
  type DiaDaFazenda,
  type FaixaDaSaude,
  type TomDaRenovacao,
  NOTA_MAXIMA,
} from '@central/dominio';
import type { FazendaDaCarteira } from './fazendasDaSessao.ts';
import type { ResumoDaCarteira, SaudeDaFazenda } from './portas.ts';

export type ClienteDaCarteira = {
  readonly clienteId: string;
  readonly clienteNome: string;
  readonly fazendaIds: ReadonlyArray<string>;
  readonly fazendas: number;
  readonly saude: number | null;
  readonly faixa: FaixaDaSaude;
  readonly areas: AreasDaSaude;
  readonly renovacaoDia: string | null;
  readonly renovacaoNota: string;
  readonly renovacaoTom: TomDaRenovacao;
  readonly ultimaVisita: string | null;
  readonly alertas: number;
};

export type ClienteEmRisco = ClienteDaCarteira & { readonly faixa: 'amarelo' | 'vermelho' };

export function emRisco(cliente: ClienteDaCarteira): cliente is ClienteEmRisco {
  const saudeBaixa = cliente.faixa === 'amarelo' || cliente.faixa === 'vermelho';
  return saudeBaixa && cliente.renovacaoTom !== 'neutro';
}

const SEM_NOTA_NO_FIM = NOTA_MAXIMA + 1;

const ORDEM_ALFABETICA = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

function saudesDasFazendas(resumo: ResumoDaCarteira, fazendaIds: ReadonlyArray<string>): ReadonlyArray<SaudeDaFazenda> {
  return resumo.saudes.filter((saude) => fazendaIds.includes(saude.fazendaId));
}

function saudeDoCliente(saudes: ReadonlyArray<SaudeDaFazenda>): Pick<ClienteDaCarteira, 'saude' | 'faixa'> {
  const calculadas = saudes.filter((saude) => saude.situacao === 'calculada' && saude.nota !== null);
  if (calculadas.length === 0) {
    const emImplantacao = saudes.some((saude) => saude.situacao === 'em_implantacao');
    return { saude: null, faixa: emImplantacao ? 'em_implantacao' : 'sem_base' };
  }
  const notas = calculadas.flatMap((saude) => (saude.nota === null ? [] : [saude.nota]));
  return {
    saude: Math.min(...notas),
    faixa: piorFaixaDaSaude(calculadas.map((saude) => saude.faixa)),
  };
}

function areasDoCliente(saudes: ReadonlyArray<SaudeDaFazenda>): AreasDaSaude {
  const daArea = (area: (typeof AREAS_DA_SAUDE)[number]) => piorEstadoDaArea(saudes.map((saude) => saude.areas[area]));
  return {
    nutricao: daArea('nutricao'),
    pastagem: daArea('pastagem'),
    sanidade: daArea('sanidade'),
    rebanho: daArea('rebanho'),
    rotina: daArea('rotina'),
  };
}

function renovacaoDoCliente(resumo: ResumoDaCarteira, clienteId: string, hoje: DiaDaFazenda) {
  const contrato = resumo.contratos.find((candidato) => candidato.clienteId === clienteId);
  if (contrato === undefined || contrato.fim === null) {
    return { renovacaoDia: null, renovacaoNota: 'sem contrato', renovacaoTom: tomDaRenovacao(null) } as const;
  }
  const fim = criarDiaDaFazenda(contrato.fim);
  if (!fim.ok) return { renovacaoDia: contrato.fim, renovacaoNota: 'sem contrato', renovacaoTom: 'neutro' } as const;
  const dias = diasParaARenovacao(hoje, fim.valor);
  const nota = dias < 0 ? 'vencido' : `em ${String(dias)} dias`;
  return { renovacaoDia: contrato.fim, renovacaoNota: nota, renovacaoTom: tomDaRenovacao(dias) } as const;
}

function ultimaVisitaDoCliente(resumo: ResumoDaCarteira, fazendaIds: ReadonlyArray<string>): string | null {
  const dias = resumo.ultimasVisitas
    .filter((visita) => fazendaIds.includes(visita.fazendaId))
    .map((visita) => visita.dia)
    .sort();
  return dias.at(-1) ?? null;
}

function clienteDaCarteira(
  fazendas: ReadonlyArray<FazendaDaCarteira>,
  resumo: ResumoDaCarteira,
  hoje: DiaDaFazenda,
): ClienteDaCarteira {
  const primeira = fazendas[0];
  if (primeira === undefined) throw new Error('cliente da carteira sem fazenda');
  const fazendaIds = fazendas.map((fazenda) => fazenda.fazendaId);
  const saudes = saudesDasFazendas(resumo, fazendaIds);
  return {
    clienteId: primeira.clienteId,
    clienteNome: primeira.clienteNome,
    fazendaIds,
    fazendas: fazendas.length,
    ...saudeDoCliente(saudes),
    areas: areasDoCliente(saudes),
    ...renovacaoDoCliente(resumo, primeira.clienteId, hoje),
    ultimaVisita: ultimaVisitaDoCliente(resumo, fazendaIds),
    alertas: resumo.alertas.filter((alerta) => fazendaIds.includes(alerta.fazendaId)).length,
  };
}

export function clientesDaCarteira(
  fazendas: ReadonlyArray<FazendaDaCarteira>,
  resumo: ResumoDaCarteira,
  hoje: DiaDaFazenda,
): ReadonlyArray<ClienteDaCarteira> {
  const porCliente = new Map<string, FazendaDaCarteira[]>();
  for (const fazenda of fazendas) {
    porCliente.set(fazenda.clienteId, [...(porCliente.get(fazenda.clienteId) ?? []), fazenda]);
  }
  return [...porCliente.values()]
    .map((doCliente) => clienteDaCarteira(doCliente, resumo, hoje))
    .sort(
      (uma, outra) =>
        (uma.saude ?? SEM_NOTA_NO_FIM) - (outra.saude ?? SEM_NOTA_NO_FIM) ||
        ORDEM_ALFABETICA.compare(uma.clienteNome, outra.clienteNome),
    );
}
