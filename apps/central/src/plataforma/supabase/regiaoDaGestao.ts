import type {
  CarteiraDaRegiaoDeExemplo,
  ClienteDaRegiao,
  ConsultorDaEquipe,
  EquipeDeExemplo,
} from '../../funcionalidades/gestao-regional/portas.ts';

export type LinhasDaRegiao = {
  readonly eu: string;
  readonly hoje: string;
  readonly equipe: ReadonlyArray<{
    readonly usuario_id: string;
    readonly papel: string;
    readonly regiao_id: string | null;
    readonly ativo: boolean;
  }>;
  readonly usuarios: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly regioes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly fazendas: ReadonlyArray<{ readonly id: string; readonly cliente_id: string }>;
  readonly clientes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly atribuicoes: ReadonlyArray<{
    readonly cliente_id: string;
    readonly consultor_id: string;
    readonly tipo: string;
    readonly inicio: string;
    readonly fim: string | null;
    readonly temporaria: boolean;
  }>;
  readonly contratos: ReadonlyArray<{
    readonly cliente_id: string;
    readonly versao: number;
    readonly fim: string;
    readonly situacao: string;
  }>;
  readonly visitas: ReadonlyArray<{ readonly consultor_id: string; readonly dia: string; readonly situacao: string }>;
  readonly composicoes: ReadonlyArray<{ readonly fazenda_id: string; readonly cabecas: number }>;
};

const MS_POR_DIA = 86_400_000;
const DIAS_DA_SEMANA = 7;
const RENOVACAO_CRITICA = 30;
const RENOVACAO_PROXIMA = 60;
const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function diasEntre(inicio: string, fim: string) {
  return Math.round((Date.parse(fim) - Date.parse(inicio)) / MS_POR_DIA);
}

function semanaDe(dia: string) {
  const desdeASegunda = (new Date(Date.parse(dia)).getUTCDay() + DIAS_DA_SEMANA - 1) % DIAS_DA_SEMANA;
  const segunda = Date.parse(dia) - desdeASegunda * MS_POR_DIA;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { inicio: iso(segunda), fim: iso(segunda + (DIAS_DA_SEMANA - 1) * MS_POR_DIA) };
}

export function periodoDe(hoje: string) {
  return `${MESES[Number(hoje.slice(5, 7)) - 1] ?? ''} ${hoje.slice(0, 4)}`;
}

function iniciaisDe(nome: string) {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? '';
  const ultima = partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : '';
  return `${primeira}${ultima}`.toUpperCase();
}

export function nomeDaRegiao(linhas: LinhasDaRegiao) {
  const minhas = linhas.equipe
    .filter((linha) => linha.usuario_id === linhas.eu && linha.ativo && linha.papel === 'gestor')
    .map(({ regiao_id }) => linhas.regioes.find(({ id }) => id === regiao_id)?.nome)
    .filter((nome) => nome !== undefined);
  return minhas.length === 0 ? 'todas as regiões' : minhas.join(', ');
}

export function atribuicoesVigentes(linhas: LinhasDaRegiao) {
  return linhas.atribuicoes.filter(({ inicio, fim }) => inicio <= linhas.hoje && (fim === null || fim > linhas.hoje));
}

export function cabecasDosClientes(linhas: LinhasDaRegiao, clientes: ReadonlySet<string>) {
  const fazendas = new Set(linhas.fazendas.filter(({ cliente_id }) => clientes.has(cliente_id)).map(({ id }) => id));
  return linhas.composicoes
    .filter(({ fazenda_id }) => fazendas.has(fazenda_id))
    .reduce((total, { cabecas }) => total + cabecas, 0);
}

export function contratoVigente(linhas: LinhasDaRegiao, clienteId: string) {
  return linhas.contratos
    .filter(({ cliente_id, situacao }) => cliente_id === clienteId && situacao === 'vigente')
    .toSorted((a, b) => b.versao - a.versao)[0];
}

function renovacao(linhas: LinhasDaRegiao, clienteId: string) {
  const contrato = contratoVigente(linhas, clienteId);
  if (contrato === undefined) {
    return { renovacaoDia: null, renovacaoNota: 'sem contrato', renovacaoTom: 'neutro' } as const;
  }
  const dias = diasEntre(linhas.hoje, contrato.fim);
  const nota = dias < 0 ? 'vencido' : `em ${String(dias)} dias`;
  if (dias <= RENOVACAO_CRITICA)
    return { renovacaoDia: contrato.fim, renovacaoNota: nota, renovacaoTom: 'danger' } as const;
  if (dias <= RENOVACAO_PROXIMA) {
    return { renovacaoDia: contrato.fim, renovacaoNota: nota, renovacaoTom: 'warning' } as const;
  }
  return { renovacaoDia: contrato.fim, renovacaoNota: nota, renovacaoTom: 'neutro' } as const;
}

export function nomeDoUsuario(linhas: LinhasDaRegiao, id: string | undefined) {
  if (id === undefined) return 'sem responsável';
  return linhas.usuarios.find((usuario) => usuario.id === id)?.nome ?? 'consultor de outra região';
}

function clienteDaRegiao(linhas: LinhasDaRegiao, cliente: { readonly id: string; readonly nome: string }) {
  const responsavel = atribuicoesVigentes(linhas).find(
    ({ cliente_id, tipo, temporaria }) => cliente_id === cliente.id && tipo === 'responsavel' && !temporaria,
  );
  const linha: ClienteDaRegiao = {
    id: cliente.id,
    nome: cliente.nome,
    fazendas: linhas.fazendas.filter(({ cliente_id }) => cliente_id === cliente.id).length,
    cabecas: cabecasDosClientes(linhas, new Set([cliente.id])),
    responsavel: nomeDoUsuario(linhas, responsavel?.consultor_id),
    saude: null,
    faixa: 'sem_base',
    foraDaMeta: [],
    nps: null,
    ...renovacao(linhas, cliente.id),
    implantacao: 'sem base',
  };
  return linha;
}

export function clientesVisiveis(linhas: LinhasDaRegiao) {
  const ids = new Set(linhas.fazendas.map(({ cliente_id }) => cliente_id));
  return linhas.clientes.filter(({ id }) => ids.has(id)).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function carteiraDaRegiao(linhas: LinhasDaRegiao): CarteiraDaRegiaoDeExemplo {
  const clientes = clientesVisiveis(linhas).map((cliente) => clienteDaRegiao(linhas, cliente));
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    totalDeClientes: clientes.length,
    notaMedia: null,
    naMeta: 0,
    atencao: 0,
    critico: 0,
    emImplantacao: 0,
    clientes,
  };
}

function consultorDaEquipe(linhas: LinhasDaRegiao, id: string): ConsultorDaEquipe {
  const nome = nomeDoUsuario(linhas, id);
  const minhas = atribuicoesVigentes(linhas).filter(({ consultor_id }) => consultor_id === id);
  const clientes = new Set(minhas.filter(({ tipo }) => tipo === 'responsavel').map(({ cliente_id }) => cliente_id));
  const visitas = linhas.visitas.filter(({ consultor_id }) => consultor_id === id);
  const semana = semanaDe(linhas.hoje);
  const cabecas = cabecasDosClientes(linhas, clientes).toLocaleString('pt-BR');
  return {
    id,
    nome,
    iniciais: iniciaisDe(nome),
    detalhe: `${String(clientes.size)} ${clientes.size === 1 ? 'cliente' : 'clientes'} · ${cabecas} cab`,
    visitasFeitas: visitas.filter(
      ({ dia, situacao }) => situacao === 'concluida' && dia.slice(0, 7) === linhas.hoje.slice(0, 7),
    ).length,
    visitasContratadas: null,
    entregasEmDia: null,
    entregasPrevistas: null,
    alertas: null,
    clientesNoVermelho: null,
    horas: null,
    capacidade: null,
    situacao: minhas.some(({ temporaria }) => temporaria) ? 'troca_temporaria' : 'sem_base',
    visitasDaSemana: visitas.filter(
      ({ dia, situacao }) => situacao !== 'cancelada' && dia >= semana.inicio && dia <= semana.fim,
    ).length,
    entregasAVencer: null,
  };
}

function consultoresDaEquipe(linhas: LinhasDaRegiao) {
  const ids = new Set(
    linhas.equipe.filter(({ papel, ativo }) => ativo && papel === 'consultor').map(({ usuario_id }) => usuario_id),
  );
  return [...ids].map((id) => consultorDaEquipe(linhas, id)).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function equipeDaRegiao(linhas: LinhasDaRegiao): EquipeDeExemplo {
  const limite = new Date(Date.parse(linhas.hoje) + RENOVACAO_PROXIMA * MS_POR_DIA).toISOString().slice(0, 10);
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    periodo: periodoDe(linhas.hoje),
    clientes: clientesVisiveis(linhas).length,
    visitasAtrasadas: linhas.visitas.filter(({ dia, situacao }) => situacao === 'agendada' && dia < linhas.hoje).length,
    entregasAlvo: null,
    entregasPercentual: null,
    clientesNoVermelho: null,
    renovacoesEm60Dias: clientesVisiveis(linhas).filter(({ id }) => {
      const contrato = contratoVigente(linhas, id);
      return contrato !== undefined && contrato.fim >= linhas.hoje && contrato.fim <= limite;
    }).length,
    cargaMedia: null,
    consultoresAcimaDaCapacidade: null,
    consultores: consultoresDaEquipe(linhas),
  };
}
