import type {
  CapacidadeEMargemDeExemplo,
  CargaDoConsultor,
  CustoDoCliente,
} from '../../funcionalidades/gestao-regional/portas.ts';
import { contratoMensalidadeNoDia, custoDaMaximaNoMes } from '@central/dominio';
import {
  atribuicoesVigentes,
  clientesVisiveis,
  contratoVigente,
  nomeDaRegiao,
  nomeDoUsuario,
  periodoDe,
  type LinhasDaRegiao,
} from './regiaoDaGestao.ts';
import { usuarioDaEquipeDesativado } from './semConsultorDaRegiao.ts';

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
    readonly vigente_desde?: string | null;
  }>;
};

export type LinhasDoCustoDoMes = {
  readonly comPadraoDeTempo: boolean;
  readonly custoPorCliente: ReadonlyArray<{
    readonly cliente_id: string;
    readonly custo_das_horas: number | null;
  }>;
  readonly escritorio: ReadonlyArray<{
    readonly consultor_id: string;
    readonly fazenda_id: string;
    readonly horas: number;
  }>;
  readonly despesas: ReadonlyArray<{
    readonly cliente_id: string | null;
    readonly repassado: number;
    readonly absorvido: number;
  }> | null;
};

export type LinhasDaCargaComCusto = LinhasDaCarga & { readonly custo: LinhasDoCustoDoMes };

const MS_POR_HORA = 3_600_000;

export function arredondar(valor: number) {
  return Math.round(valor * 10) / 10;
}

function horasDaVisita(visita: LinhasDaCarga['visitas'][number]) {
  if (visita.situacao !== 'concluida' || visita.checkin_em === null || visita.checkout_em === null) return 0;
  return Math.max(0, Date.parse(visita.checkout_em) - Date.parse(visita.checkin_em)) / MS_POR_HORA;
}

export function somarHoras(visitas: LinhasDaCarga['visitas']) {
  return arredondar(visitas.reduce((total, visita) => total + horasDaVisita(visita), 0));
}

function doMes(linhas: LinhasDaRegiao, carga: LinhasDaCarga) {
  return carga.visitas.filter(({ dia }) => dia.slice(0, 7) === linhas.hoje.slice(0, 7) && dia <= linhas.hoje);
}

export function fazendasDoCliente(linhas: LinhasDaRegiao, clienteId: string) {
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

function horasDeEscritorioDo(custo: LinhasDoCustoDoMes | undefined, consultorId: string) {
  if (custo === undefined || !custo.comPadraoDeTempo) return 0;
  return custo.escritorio
    .filter(({ consultor_id }) => consultor_id === consultorId)
    .reduce((total, { horas }) => total + horas, 0);
}

export function cargaDaRegiao(
  linhas: LinhasDaRegiao,
  carga: LinhasDaCarga & { readonly custo?: LinhasDoCustoDoMes },
): ReadonlyArray<CargaDoConsultor> {
  const visitas = doMes(linhas, carga);
  return consultoresAtivos(linhas)
    .map((id) => ({
      id,
      nome: nomeDoUsuario(linhas, id),
      horas: arredondar(
        somarHoras(visitas.filter(({ consultor_id }) => consultor_id === id)) + horasDeEscritorioDo(carga.custo, id),
      ),
      capacidade: capacidadeDe(linhas, carga, id),
    }))
    .toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function atribuicaoFixa(linhas: LinhasDaRegiao, clienteId: string, tipo: string) {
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
  const valores = carga.valores
    .filter(({ contrato_id }) => contrato_id === contrato?.id)
    .map((valor) => ({
      versao: valor.contrato_versao,
      mensalidade: valor.mensalidade,
      vigenteDesde: valor.vigente_desde ?? null,
    }));
  return contratoMensalidadeNoDia(valores, linhas.hoje);
}

function escritorioDoCliente(carga: LinhasDaCargaComCusto, fazendas: ReadonlySet<string>) {
  return arredondar(
    carga.custo.escritorio
      .filter(({ fazenda_id }) => fazendas.has(fazenda_id))
      .reduce((total, { horas }) => total + horas, 0),
  );
}

function custoDasHorasDo(carga: LinhasDaCargaComCusto, clienteId: string) {
  const linha = carga.custo.custoPorCliente.find(({ cliente_id }) => cliente_id === clienteId);
  return linha === undefined ? null : linha.custo_das_horas;
}

function somar(valores: ReadonlyArray<number>) {
  return Math.round(valores.reduce((total, valor) => total + valor, 0) * 100) / 100;
}

function custoDoCliente(
  linhas: LinhasDaRegiao,
  carga: LinhasDaCargaComCusto,
  cliente: { readonly id: string; readonly nome: string },
): CustoDoCliente {
  const fazendas = fazendasDoCliente(linhas, cliente.id);
  const horasDeVisita = somarHoras(doMes(linhas, carga).filter(({ fazenda_id }) => fazendas.has(fazenda_id)));
  const horasDeEscritorio = escritorioDoCliente(carga, fazendas);
  const despesas = carga.custo.despesas?.filter(({ cliente_id }) => cliente_id === cliente.id) ?? null;
  const absorvidas = despesas === null ? null : somar(despesas.map(({ absorvido }) => absorvido));
  const custoDoMes = carga.custo.comPadraoDeTempo
    ? custoDaMaximaNoMes({
        parcelas: [{ horas: horasDeVisita + horasDeEscritorio, custoDasHoras: custoDasHorasDo(carga, cliente.id) }],
        despesasAbsorvidas: absorvidas,
      })
    : null;
  return {
    id: cliente.id,
    cliente: cliente.nome,
    consultor: nomeDoUsuario(linhas, atribuicaoFixa(linhas, cliente.id, 'responsavel')),
    horasDeVisita,
    horasDeEscritorio: carga.custo.comPadraoDeTempo ? horasDeEscritorio : null,
    despesas: absorvidas,
    repassado: despesas === null ? null : somar(despesas.map(({ repassado }) => repassado)),
    custoDoMes,
    mensalidade: mensalidadeDe(linhas, carga, cliente.id),
    contrato: contratoVigente(linhas, cliente.id) === undefined ? 'nao_cadastrado' : 'cadastrado',
  };
}

function somaComBase(valores: ReadonlyArray<number | null>) {
  if (valores.length === 0 || valores.some((valor) => valor === null)) return null;
  return valores.reduce<number>((total, valor) => total + (valor ?? 0), 0);
}

export function capacidadeEMargemDaRegiao(
  linhas: LinhasDaRegiao,
  carga: LinhasDaCargaComCusto,
): CapacidadeEMargemDeExemplo {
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
      horasDeEscritorio: somaComBase(clientes.map(({ horasDeEscritorio }) => horasDeEscritorio)),
      despesas: somaComBase(clientes.map(({ despesas }) => despesas)),
      repassado: somaComBase(clientes.map(({ repassado }) => repassado)),
      custoDoMes: somaComBase(clientes.map(({ custoDoMes }) => custoDoMes)),
      mensalidade: somaComBase(clientes.map(({ mensalidade }) => mensalidade)),
    },
  };
}
