import type { PedidoDeRelatorio } from '@central/contratos';
import { calcularDesvioDeConsumo, calcularDesvioDoLote, falha, sucesso } from '@central/dominio';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoUsuario, type ClienteDoServidor } from './clienteDoServidor.ts';
import {
  gerarPdfDoHistorico,
  type LinhaDeDesvioDoLote,
  type LinhaDoRelatorio,
} from './pdf-da-entrega/relatorioDoHistorico.ts';
import type { ServidorDosRelatorios } from '../relatoriosDoHistorico.ts';
import { relogioDoServidor } from './relogio.ts';

export type Evento = {
  readonly id: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly situacao: string;
  readonly payload: unknown;
};

const COLUNAS = 'id, dia_fato, registrado_em, autor_id, situacao, payload';
const SITUACOES = ['aceito', 'em_revisao', 'aguardando_aprovacao'];

function campo(payload: unknown, nome: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(nome in payload)) return null;
  return Reflect.get(payload, nome);
}

function texto(payload: unknown, nome: string): string | null {
  const valor = campo(payload, nome);
  return typeof valor === 'string' ? valor : null;
}

function numeroOuZero(payload: unknown, nome: string): number {
  const valor = campo(payload, nome);
  return typeof valor === 'number' ? valor : 0;
}

function numeroOuNulo(payload: unknown, nome: string): number | null {
  const valor = campo(payload, nome);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

function diasDoPeriodo(inicio: string, fim: string): number {
  const de = new Date(`${inicio}T00:00:00Z`).getTime();
  const ate = new Date(`${fim}T23:59:59Z`).getTime();
  return Math.max(1, Math.ceil((ate - de) / 86_400_000));
}

function diaCurto(dia: string): string {
  const [, mes, diaDoMes] = dia.split('-');
  return diaDoMes === undefined || mes === undefined ? dia : `${diaDoMes}/${mes}`;
}

export type Cadastro = {
  readonly fazenda: string;
  readonly nomes: ReadonlyMap<string, string>;
  readonly cochos: ReadonlyMap<string, string>;
  readonly pastos: ReadonlyMap<string, { nome: string; retiroId: string | null }>;
  readonly retiros: ReadonlyMap<string, string>;
  readonly lotes: ReadonlyMap<string, { nome: string; cabecas: number }>;
  readonly pesoDoSacoKg: number | null;
};

export function consultaDeAutores(autores: ReadonlyArray<string>): ReadonlyArray<string> | null {
  return autores.length === 0 ? null : autores;
}

export function nomesDaConsulta(
  consulta: ReadonlyArray<string> | null,
  resposta: {
    readonly data: ReadonlyArray<{ readonly id: string; readonly nome: string }> | null;
    readonly error: unknown;
  },
): ReadonlyMap<string, string> | null {
  if (consulta === null) return new Map();
  if (resposta.error !== null) return null;
  return new Map((resposta.data ?? []).map((linha) => [linha.id, linha.nome]));
}

async function lerCadastro(cliente: ClienteDoServidor, fazendaId: string, autores: ReadonlyArray<string>) {
  const consulta = consultaDeAutores(autores);
  const [cochos, pastos, retiros, fazenda, lotes, composicoes, configuracao] = await Promise.all([
    cliente.from('cocho').select('id, pasto_id').eq('fazenda_id', fazendaId),
    cliente.from('pasto').select('id, nome, retiro_id').eq('fazenda_id', fazendaId),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('fazenda').select('nome').eq('id', fazendaId).maybeSingle(),
    cliente.from('lote').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('lote_composicao').select('lote_id, cabecas').eq('fazenda_id', fazendaId),
    cliente.from('configuracao_da_fazenda').select('peso_do_saco_kg').eq('fazenda_id', fazendaId).maybeSingle(),
  ]);
  if (cochos.error !== null || pastos.error !== null || retiros.error !== null) return null;
  if (fazenda.error !== null || fazenda.data === null) return null;
  if (lotes.error !== null || composicoes.error !== null || configuracao.error !== null) return null;
  const resposta =
    consulta === null ? { data: [], error: null } : await cliente.from('usuario').select('id, nome').in('id', consulta);
  const nomes = nomesDaConsulta(consulta, resposta);
  if (nomes === null) return null;
  const cabecasPorLote = new Map<string, number>();
  composicoes.data.forEach((linha) => {
    cabecasPorLote.set(linha.lote_id, (cabecasPorLote.get(linha.lote_id) ?? 0) + linha.cabecas);
  });
  return {
    fazenda: fazenda.data.nome,
    nomes,
    cochos: new Map(cochos.data.map((linha) => [linha.id, linha.pasto_id])),
    pastos: new Map(pastos.data.map((linha) => [linha.id, { nome: linha.nome, retiroId: linha.retiro_id }])),
    retiros: new Map(retiros.data.map((linha) => [linha.id, linha.nome])),
    lotes: new Map(
      lotes.data.map((linha) => [linha.id, { nome: linha.nome, cabecas: cabecasPorLote.get(linha.id) ?? 0 }]),
    ),
    pesoDoSacoKg: configuracao.data?.peso_do_saco_kg ?? null,
  } satisfies Cadastro;
}

function temSobra(payload: unknown): boolean {
  const reservatorio = campo(campo(payload, 'detalhes'), 'reservatorio');
  return numeroOuZero(reservatorio, 'sacosAntes') > 0;
}

function problemasDo(payload: unknown): string {
  const detalhes = campo(payload, 'detalhes');
  const motivos: string[] = [];
  if (campo(detalhes, 'cochoRuim') === true) motivos.push('Qualidade do cocho ruim');
  if (temSobra(payload)) motivos.push('Sobra no cocho antes do abastecimento');
  return motivos.join(' · ');
}

function textoDoCocho(payload: unknown): string {
  const ruim = campo(campo(payload, 'detalhes'), 'cochoRuim');
  if (ruim === true) return 'Ruim';
  return ruim === false ? 'Boa' : 'Sem dado';
}

function pastoDoLancamento(evento: Evento, cadastro: Cadastro) {
  const cocho = texto(evento.payload, 'cochoId');
  const pastoId = cocho === null ? '' : cadastro.cochos.get(cocho);
  return pastoId === undefined ? undefined : cadastro.pastos.get(pastoId);
}

function nomeDaFazenda(cadastro: Cadastro, pasto: ReturnType<typeof pastoDoLancamento>) {
  const retiro = pasto === undefined ? '' : (pasto.retiroId ?? '');
  return { retiro: cadastro.retiros.get(retiro) ?? 'Sem retiro', pasto: pasto?.nome ?? 'Pasto não encontrado' };
}

export function linhaDo(evento: Evento, cadastro: Cadastro): LinhaDoRelatorio {
  const pasto = pastoDoLancamento(evento, cadastro);
  const nomes = nomeDaFazenda(cadastro, pasto);
  const reservatorio = campo(campo(evento.payload, 'detalhes'), 'reservatorio');
  const local = campo(campo(evento.payload, 'detalhes'), 'local');
  const esperadoSacos = numeroOuNulo(evento.payload, 'sacosDaInstrucao');
  const realizadoSacos = numeroOuZero(evento.payload, 'sacos');
  return {
    dia: diaCurto(evento.dia_fato),
    retiro: nomes.retiro,
    pasto: nomes.pasto,
    sacos: realizadoSacos + numeroOuZero(reservatorio, 'sacosColocados'),
    cocho: textoDoCocho(evento.payload),
    sobra: temSobra(evento.payload) ? 'Sobra' : 'Sem sobra',
    autor: cadastro.nomes.get(evento.autor_id) ?? 'Sem nome',
    envio: evento.situacao === 'aceito' ? 'Enviado' : 'Em revisão',
    latitude: numeroOuNulo(local, 'latitude'),
    longitude: numeroOuNulo(local, 'longitude'),
    esperadoSacos,
    realizadoSacos,
    desvioSacos: esperadoSacos === null ? null : calcularDesvioDeConsumo(esperadoSacos, realizadoSacos),
    problemas: problemasDo(evento.payload),
  };
}

export function desviosDosLotes(
  eventos: ReadonlyArray<Evento>,
  linhas: ReadonlyArray<LinhaDoRelatorio>,
  cadastro: Cadastro,
  inicio: string,
  fim: string,
): ReadonlyArray<LinhaDeDesvioDoLote> {
  const porLote = new Map<string, { linhas: LinhaDoRelatorio[]; esperadoSacos: number; realizadoSacos: number }>();
  eventos.forEach((evento, indice) => {
    const loteId = texto(evento.payload, 'loteId');
    const linha = linhas[indice];
    if (loteId === null || linha === undefined) return;
    const atual = porLote.get(loteId) ?? { linhas: [], esperadoSacos: 0, realizadoSacos: 0 };
    atual.linhas.push(linha);
    atual.esperadoSacos += linha.esperadoSacos ?? 0;
    atual.realizadoSacos += linha.realizadoSacos ?? 0;
    porLote.set(loteId, atual);
  });
  const dias = diasDoPeriodo(inicio, fim);
  return [...porLote.entries()].flatMap(([loteId, grupo]) => {
    const lote = cadastro.lotes.get(loteId);
    const primeira = grupo.linhas[0];
    const peso = cadastro.pesoDoSacoKg;
    if (lote === undefined || primeira === undefined || lote.cabecas <= 0 || peso === null || peso <= 0) return [];
    if (grupo.esperadoSacos <= 0) return [];
    const calculado = calcularDesvioDoLote({
      esperadoSacos: grupo.esperadoSacos,
      realizadoSacos: grupo.realizadoSacos,
      cabecas: lote.cabecas,
      dias,
      pesoDoSacoKg: peso,
    });
    if (calculado === null) return [];
    return [
      {
        retiro: primeira.retiro,
        pasto: primeira.pasto,
        lote: lote.nome,
        cabecas: lote.cabecas,
        dias,
        esperadoG: calculado.esperadoG,
        realizadoG: calculado.realizadoG,
        desvio: calculado.desvio,
      },
    ];
  });
}

const PAGINA_DE_EVENTOS = 1000;

async function lerEventosPaginados(cliente: ClienteDoServidor, pedido: PedidoDeRelatorio) {
  const todos: Evento[] = [];
  for (let de = 0; ; de += PAGINA_DE_EVENTOS) {
    const pagina = await cliente
      .from('evento')
      .select(COLUNAS)
      .eq('fazenda_id', pedido.fazendaId)
      .eq('tipo', 'distribuicao')
      .gte('dia_fato', pedido.inicio)
      .lte('dia_fato', pedido.fim)
      .in('situacao', SITUACOES)
      .order('registrado_em')
      .order('id')
      .range(de, de + PAGINA_DE_EVENTOS - 1);
    if (pagina.error !== null) return null;
    todos.push(...pagina.data);
    if (pagina.data.length < PAGINA_DE_EVENTOS) return todos;
  }
}

export function criarGeradorDoRelatorio(ambiente: AmbienteDoServidor): ServidorDosRelatorios['gerarRelatorio'] {
  return async (pedido: PedidoDeRelatorio, token: string) => {
    const cliente = criarClienteDoUsuario(ambiente, token);
    const eventos = await lerEventosPaginados(cliente, pedido);
    if (eventos === null) return falha({ codigo: 'falha_no_servidor' });
    const autores = [...new Set(eventos.map((evento) => evento.autor_id))];
    const cadastro = await lerCadastro(cliente, pedido.fazendaId, autores);
    if (cadastro === null) return falha({ codigo: 'falha_no_servidor' });
    const linhas = eventos.map((evento) => linhaDo(evento, cadastro));
    const desvios = desviosDosLotes(eventos, linhas, cadastro, pedido.inicio, pedido.fim);
    const pdf = await gerarPdfDoHistorico({
      fazenda: cadastro.fazenda,
      saida: pedido.saida,
      inicio: pedido.inicio,
      fim: pedido.fim,
      geradoEm: new Date(relogioDoServidor.agora()),
      linhas,
      desvios,
    });
    return sucesso({ pdf, linhas: linhas.length });
  };
}
