import type { PedidoDeRelatorio } from '@central/contratos';
import { calcularDesvioDeConsumo, calcularDesvioDoLote, falha, sucesso } from '@central/dominio';
import type { AmbienteDoServidor } from './ambiente.ts';
import { lerCadastro, type Cadastro } from './cadastroDoRelatorio.ts';
import { criarClienteDoUsuario, type ClienteDoServidor } from './clienteDoServidor.ts';
import {
  gerarPdfDoHistorico,
  type LinhaDeDesvioDoLote,
  type LinhaDoRelatorio,
} from './pdf-da-entrega/relatorioDoHistorico.ts';
import type { ServidorDosRelatorios } from '../relatoriosDoHistorico.ts';

export { consultaDeAutores, nomesDaConsulta } from './cadastroDoRelatorio.ts';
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
  const esperadoSacos = numeroOuNulo(evento.payload, 'instrucaoSacos');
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

type GrupoDeLote = {
  linhas: LinhaDoRelatorio[];
  esperadoSacos: number;
  realizadoSacos: number;
  metaG: number | null;
  entregueKg: number;
};

type EventoDaLinha = {
  readonly evento: Evento;
  readonly linha: LinhaDoRelatorio;
  readonly cadastro: Cadastro;
};

function valorOuZero(valor: number | null | undefined): number {
  return typeof valor === 'number' ? valor : 0;
}

function metaDoGrupo(grupo: GrupoDeLote, suplemento: { readonly metaG: number } | undefined): number | null {
  if (grupo.metaG !== null) return grupo.metaG;
  return suplemento?.metaG ?? null;
}

function acrescentarNoGrupo(grupo: GrupoDeLote, eventoDaLinha: EventoDaLinha): GrupoDeLote {
  const suplemento = eventoDaLinha.cadastro.suplementos.get(texto(eventoDaLinha.evento.payload, 'suplementoId') ?? '');
  const peso = suplemento?.pesoKg ?? eventoDaLinha.cadastro.pesoDoSacoKg;
  return {
    ...grupo,
    linhas: [...grupo.linhas, eventoDaLinha.linha],
    esperadoSacos: grupo.esperadoSacos + valorOuZero(eventoDaLinha.linha.esperadoSacos),
    realizadoSacos: grupo.realizadoSacos + valorOuZero(eventoDaLinha.linha.realizadoSacos),
    metaG: metaDoGrupo(grupo, suplemento),
    entregueKg: peso === null ? grupo.entregueKg : grupo.entregueKg + eventoDaLinha.linha.sacos * peso,
  };
}

function gruposPorLote(
  eventos: ReadonlyArray<Evento>,
  linhas: ReadonlyArray<LinhaDoRelatorio>,
  cadastro: Cadastro,
): ReadonlyMap<string, GrupoDeLote> {
  const porLote = new Map<string, GrupoDeLote>();
  eventos.forEach((evento, indice) => {
    const loteId = texto(evento.payload, 'loteId');
    const linha = linhas[indice];
    if (loteId === null || linha === undefined) return;
    const atual: GrupoDeLote = porLote.get(loteId) ?? {
      linhas: [],
      esperadoSacos: 0,
      realizadoSacos: 0,
      metaG: null,
      entregueKg: 0,
    };
    porLote.set(loteId, acrescentarNoGrupo(atual, { evento, linha, cadastro }));
  });
  return porLote;
}

function desvioDoGrupo(entrada: {
  readonly loteId: string;
  readonly grupo: GrupoDeLote;
  readonly cadastro: Cadastro;
  readonly dias: number;
}): LinhaDeDesvioDoLote | null {
  const lote = entrada.cadastro.lotes.get(entrada.loteId);
  const primeira = entrada.grupo.linhas[0];
  if (lote === undefined || primeira === undefined || lote.cabecas <= 0 || entrada.grupo.metaG === null) return null;
  const calculado = calcularDesvioDoLote({
    metaG: entrada.grupo.metaG,
    cabecas: lote.cabecas,
    dias: entrada.dias,
    entregueKg: entrada.grupo.entregueKg,
  });
  if (calculado === null) return null;
  return {
    retiro: primeira.retiro,
    pasto: primeira.pasto,
    lote: lote.nome,
    cabecas: lote.cabecas,
    dias: entrada.dias,
    esperadoG: calculado.esperadoG,
    realizadoG: calculado.realizadoG,
    desvio: calculado.desvio,
  };
}

export function desviosDosLotes(entrada: {
  readonly eventos: ReadonlyArray<Evento>;
  readonly linhas: ReadonlyArray<LinhaDoRelatorio>;
  readonly cadastro: Cadastro;
  readonly inicio: string;
  readonly fim: string;
}): ReadonlyArray<LinhaDeDesvioDoLote> {
  const dias = diasDoPeriodo(entrada.inicio, entrada.fim);
  return [...gruposPorLote(entrada.eventos, entrada.linhas, entrada.cadastro).entries()].flatMap(([loteId, grupo]) => {
    const desvio = desvioDoGrupo({ loteId, grupo, cadastro: entrada.cadastro, dias });
    return desvio === null ? [] : [desvio];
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
    const desvios = desviosDosLotes({ eventos, linhas, cadastro, inicio: pedido.inicio, fim: pedido.fim });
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
