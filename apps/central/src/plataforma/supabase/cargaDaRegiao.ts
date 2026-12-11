import type {
  CapacidadeEMargemDeExemplo,
  CargaDoConsultor,
  ClienteParaDistribuir,
  CustoDoCliente,
  DistribuicaoDeExemplo,
} from '../../funcionalidades/gestao-regional/portas.ts';
import {
  atribuicoesVigentes,
  clientesVisiveis,
  contratoVigente,
  nomeDaRegiao,
  nomeDoUsuario,
  periodoDe,
  type LinhasDaRegiao,
} from './regiaoDaGestao.ts';
import { clienteSemConsultor, usuarioDaEquipeDesativado } from './semConsultorDaRegiao.ts';

export type LinhasDaCarga = {
  readonly visitas: ReadonlyArray<{
    readonly consultor_id: string;
    readonly fazenda_id: string;
    readonly dia: string;
    readonly situacao: string;
    readonly checkin_em: string | null;
    readonly checkout_em: string | null;
  }>;
  readonly capacidades: ReadonlyArray<{
    readonly usuario_id: string;
    readonly horas_por_mes: number;
    readonly vigente_desde: string;
  }>;
  readonly contratos: ReadonlyArray<{ readonly id: string; readonly cliente_id: string; readonly versao: number }>;
  readonly valores: ReadonlyArray<{
    readonly contrato_id: string;
    readonly contrato_versao: number;
    readonly mensalidade: number;
  }>;
};

const MS_POR_HORA = 3_600_000;
const MS_POR_DIA = 86_400_000;
const DIAS_DA_JANELA_DE_MEDIA = 90;
const MESES_DA_JANELA_DE_MEDIA = 3;

function arredondar(valor: number) {
  return Math.round(valor * 10) / 10;
}

function horasDaVisita(visita: LinhasDaCarga['visitas'][number]) {
  if (visita.situacao !== 'concluida' || visita.checkin_em === null || visita.checkout_em === null) return 0;
  return Math.max(0, Date.parse(visita.checkout_em) - Date.parse(visita.checkin_em)) / MS_POR_HORA;
}

function somarHoras(visitas: LinhasDaCarga['visitas']) {
  return arredondar(visitas.reduce((total, visita) => total + horasDaVisita(visita), 0));
}

function doMes(linhas: LinhasDaRegiao, carga: LinhasDaCarga) {
  return carga.visitas.filter(({ dia }) => dia.slice(0, 7) === linhas.hoje.slice(0, 7) && dia <= linhas.hoje);
}

function fazendasDoCliente(linhas: LinhasDaRegiao, clienteId: string) {
  return new Set(linhas.fazendas.filter(({ cliente_id }) => cliente_id === clienteId).map(({ id }) => id));
}

function capacidadeDe(linhas: LinhasDaRegiao, carga: LinhasDaCarga, usuarioId: string) {
  const vigente = carga.capacidades
    .filter(({ usuario_id, vigente_desde }) => usuario_id === usuarioId && vigente_desde <= linhas.hoje)
    .toSorted((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0];
  return vigente === undefined ? null : vigente.horas_por_mes;
}

export function consultoresAtivos(linhas: LinhasDaRegiao) {
  return [
    ...new Set(
      linhas.equipe
        .filter(
          ({ usuario_id, papel, ativo }) =>
            ativo && papel === 'consultor' && !usuarioDaEquipeDesativado(linhas, usuario_id),
        )
        .map(({ usuario_id }) => usuario_id),
    ),
  ];
}

export function cargaDaRegiao(linhas: LinhasDaRegiao, carga: LinhasDaCarga): ReadonlyArray<CargaDoConsultor> {
  const visitas = doMes(linhas, carga);
  return consultoresAtivos(linhas)
    .map((id) => ({
      id,
      nome: nomeDoUsuario(linhas, id),
      horas: somarHoras(visitas.filter(({ consultor_id }) => consultor_id === id)),
      capacidade: capacidadeDe(linhas, carga, id),
    }))
    .toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function atribuicaoFixa(linhas: LinhasDaRegiao, clienteId: string, tipo: string) {
  return atribuicoesVigentes(linhas).find(
    (linha) => linha.cliente_id === clienteId && linha.tipo === tipo && !linha.temporaria,
  )?.consultor_id;
}

function mensalidadeDe(linhas: LinhasDaRegiao, carga: LinhasDaCarga, clienteId: string) {
  const vigente = contratoVigente(linhas, clienteId);
  if (vigente === undefined) return null;
  const contrato = carga.contratos.find(
    ({ cliente_id, versao }) => cliente_id === clienteId && versao === vigente.versao,
  );
  const valor = carga.valores
    .filter(({ contrato_id }) => contrato_id === contrato?.id)
    .toSorted((a, b) => b.contrato_versao - a.contrato_versao)[0];
  return valor === undefined ? null : valor.mensalidade;
}

function custoDoCliente(
  linhas: LinhasDaRegiao,
  carga: LinhasDaCarga,
  cliente: { readonly id: string; readonly nome: string },
): CustoDoCliente {
  const fazendas = fazendasDoCliente(linhas, cliente.id);
  return {
    id: cliente.id,
    cliente: cliente.nome,
    consultor: nomeDoUsuario(linhas, atribuicaoFixa(linhas, cliente.id, 'responsavel')),
    horasDeVisita: somarHoras(doMes(linhas, carga).filter(({ fazenda_id }) => fazendas.has(fazenda_id))),
    horasDeEscritorio: null,
    despesas: null,
    custoDoMes: null,
    mensalidade: mensalidadeDe(linhas, carga, cliente.id),
  };
}

function somaComBase(valores: ReadonlyArray<number | null>) {
  if (valores.length === 0 || valores.some((valor) => valor === null)) return null;
  return valores.reduce<number>((total, valor) => total + (valor ?? 0), 0);
}

export function capacidadeEMargemDaRegiao(linhas: LinhasDaRegiao, carga: LinhasDaCarga): CapacidadeEMargemDeExemplo {
  const alcance = nomeDaRegiao(linhas);
  const clientes = clientesVisiveis(linhas).map((cliente) => custoDoCliente(linhas, carga, cliente));
  return {
    origem: 'banco',
    alcance,
    periodo: periodoDe(linhas.hoje),
    carga: cargaDaRegiao(linhas, carga),
    clientes,
    total: {
      rotulo: `${alcance} · ${String(clientes.length)} ${clientes.length === 1 ? 'cliente' : 'clientes'}`,
      horasDeVisita: arredondar(clientes.reduce((total, { horasDeVisita }) => total + horasDeVisita, 0)),
      horasDeEscritorio: null,
      despesas: null,
      custoDoMes: null,
      mensalidade: somaComBase(clientes.map(({ mensalidade }) => mensalidade)),
    },
  };
}

function trocaAte(linhas: LinhasDaRegiao, clienteId: string) {
  return (
    linhas.atribuicoes
      .filter(
        ({ cliente_id, temporaria, fim }) =>
          cliente_id === clienteId && temporaria && fim !== null && fim > linhas.hoje,
      )
      .map(({ fim }) => fim)
      .toSorted()
      .at(-1) ?? null
  );
}

function clienteParaDistribuir(
  linhas: LinhasDaRegiao,
  carga: LinhasDaCarga,
  cliente: { readonly id: string; readonly nome: string },
): ClienteParaDistribuir {
  const fazendas = fazendasDoCliente(linhas, cliente.id);
  const desde = new Date(Date.parse(linhas.hoje) - DIAS_DA_JANELA_DE_MEDIA * MS_POR_DIA).toISOString().slice(0, 10);
  const responsavel = atribuicaoFixa(linhas, cliente.id, 'responsavel');
  const recentes = carga.visitas.filter(
    ({ fazenda_id, dia }) => fazendas.has(fazenda_id) && dia > desde && dia <= linhas.hoje,
  );
  return {
    id: cliente.id,
    nome: cliente.nome,
    detalhe: `${String(fazendas.size)} ${fazendas.size === 1 ? 'fazenda' : 'fazendas'}`,
    horasPorMes: arredondar(somarHoras(recentes) / MESES_DA_JANELA_DE_MEDIA),
    responsavel: responsavel ?? '',
    secundario: atribuicaoFixa(linhas, cliente.id, 'secundario') ?? '',
    trocaAte: trocaAte(linhas, cliente.id),
    semConsultor: clienteSemConsultor(linhas, responsavel),
  };
}

export function distribuicaoDaRegiao(linhas: LinhasDaRegiao, carga: LinhasDaCarga): DistribuicaoDeExemplo {
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    hoje: linhas.hoje,
    consultores: cargaDaRegiao(linhas, carga),
    clientes: clientesVisiveis(linhas).map((cliente) => clienteParaDistribuir(linhas, carga, cliente)),
  };
}
