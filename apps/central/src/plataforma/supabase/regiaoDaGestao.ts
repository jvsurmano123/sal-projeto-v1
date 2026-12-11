import {
  criarDiaDaFazenda,
  DIAS_DA_RENOVACAO_PROXIMA,
  diasParaARenovacao,
  tomDaRenovacao,
  type FaixaDaSaude,
} from '@central/dominio';
import type {
  CarteiraDaRegiaoDeExemplo,
  ClienteDaRegiao,
  ConsultorDaEquipe,
  EquipeDeExemplo,
} from '../../funcionalidades/gestao-regional/portas.ts';
import {
  areasForaDaMeta,
  faixaDaCarteira,
  faixaDoCliente,
  IMPLANTACAO,
  saudeDoCliente,
  saudesDoCliente,
} from './saudeDaRegiao.ts';

export type LinhasDaRegiao = {
  readonly eu: string;
  readonly hoje: string;
  readonly equipe: ReadonlyArray<{
    readonly usuario_id: string;
    readonly papel: string;
    readonly regiao_id: string | null;
    readonly ativo: boolean;
  }>;
  readonly usuarios: ReadonlyArray<{ readonly id: string; readonly nome: string; readonly ativo: boolean }>;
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
  readonly saudes: ReadonlyArray<{
    readonly fazenda_id: string;
    readonly cliente_id: string;
    readonly situacao: string;
    readonly nota: number | null;
    readonly faixa: string;
    readonly areas: unknown;
  }>;
};

const MS_POR_DIA = 86_400_000;
const DIAS_DA_SEMANA = 7;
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
    return {
      renovacaoDia: null,
      renovacaoNota: 'sem contrato',
      renovacaoTom: tomDaRenovacao(null),
    } as const;
  }
  const hoje = criarDiaDaFazenda(linhas.hoje);
  const fim = criarDiaDaFazenda(contrato.fim);
  if (!hoje.ok || !fim.ok) {
    return {
      renovacaoDia: contrato.fim,
      renovacaoNota: 'sem contrato',
      renovacaoTom: tomDaRenovacao(null),
    } as const;
  }
  const dias = diasParaARenovacao(hoje.valor, fim.valor);
  const nota = dias < 0 ? 'vencido' : `em ${String(dias)} dias`;
  return { renovacaoDia: contrato.fim, renovacaoNota: nota, renovacaoTom: tomDaRenovacao(dias) };
}

export function nomeDoUsuario(linhas: LinhasDaRegiao, id: string | undefined) {
  if (id === undefined) return 'sem responsável';
  return linhas.usuarios.find((usuario) => usuario.id === id)?.nome ?? 'consultor de outra região';
}

export function usuarioDaEquipeDesativado(linhas: LinhasDaRegiao, id: string) {
  return linhas.usuarios.some((usuario) => usuario.id === id && !usuario.ativo);
}

function consultorSemAcesso(linhas: LinhasDaRegiao, id: string) {
  const lugares = linhas.equipe.filter(({ usuario_id }) => usuario_id === id);
  const visivel = lugares.length > 0 || linhas.usuarios.some((usuario) => usuario.id === id);
  if (!visivel) return false;
  if (usuarioDaEquipeDesativado(linhas, id)) return true;
  return lugares.length > 0 && !lugares.some(({ papel, ativo }) => ativo && papel === 'consultor');
}

export function clienteSemConsultor(linhas: LinhasDaRegiao, consultorId: string | undefined) {
  return consultorId === undefined || consultorSemAcesso(linhas, consultorId);
}

type ClienteAvaliado = { readonly cliente: ClienteDaRegiao; readonly faixa: FaixaDaSaude };

function clienteDaRegiao(
  linhas: LinhasDaRegiao,
  cliente: { readonly id: string; readonly nome: string },
): ClienteAvaliado {
  const responsavel = atribuicoesVigentes(linhas).find(
    ({ cliente_id, tipo, temporaria }) => cliente_id === cliente.id && tipo === 'responsavel' && !temporaria,
  );
  const saudes = saudesDoCliente(linhas.saudes, cliente.id);
  const faixa = faixaDoCliente(saudes);
  const semConsultor = clienteSemConsultor(linhas, responsavel?.consultor_id);
  return {
    faixa,
    cliente: {
      id: cliente.id,
      nome: cliente.nome,
      fazendas: linhas.fazendas.filter(({ cliente_id }) => cliente_id === cliente.id).length,
      cabecas: cabecasDosClientes(linhas, new Set([cliente.id])),
      responsavel: semConsultor ? 'Sem consultor' : nomeDoUsuario(linhas, responsavel?.consultor_id),
      semConsultor,
      saude: saudeDoCliente(saudes),
      faixa: faixaDaCarteira(faixa),
      foraDaMeta: areasForaDaMeta(saudes),
      nps: null,
      ...renovacao(linhas, cliente.id),
      implantacao: faixa === 'em_implantacao' ? IMPLANTACAO : '',
    },
  };
}

export function clientesVisiveis(linhas: LinhasDaRegiao) {
  const ids = new Set(linhas.fazendas.map(({ cliente_id }) => cliente_id));
  return linhas.clientes.filter(({ id }) => ids.has(id)).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function carteiraDaRegiao(linhas: LinhasDaRegiao): CarteiraDaRegiaoDeExemplo {
  const avaliados = clientesVisiveis(linhas).map((cliente) => clienteDaRegiao(linhas, cliente));
  const clientes = avaliados.map(({ cliente }) => cliente);
  const notas = clientes.flatMap(({ saude }) => (saude === null ? [] : [saude]));
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    totalDeClientes: clientes.length,
    notaMedia: notas.length === 0 ? null : Math.round(notas.reduce((soma, nota) => soma + nota, 0) / notas.length),
    naMeta: avaliados.filter(({ faixa }) => faixa === 'verde').length,
    atencao: avaliados.filter(({ faixa }) => faixa === 'amarelo').length,
    critico: avaliados.filter(({ faixa }) => faixa === 'vermelho').length,
    emImplantacao: avaliados.filter(({ faixa }) => faixa === 'em_implantacao').length,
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
    linhas.equipe
      .filter(({ usuario_id, papel, ativo }) => ativo && papel === 'consultor' && !usuarioDaEquipeDesativado(linhas, usuario_id))
      .map(({ usuario_id }) => usuario_id),
  );
  return [...ids].map((id) => consultorDaEquipe(linhas, id)).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function equipeDaRegiao(linhas: LinhasDaRegiao): EquipeDeExemplo {
  const limite = new Date(Date.parse(linhas.hoje) + DIAS_DA_RENOVACAO_PROXIMA * MS_POR_DIA).toISOString().slice(0, 10);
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
