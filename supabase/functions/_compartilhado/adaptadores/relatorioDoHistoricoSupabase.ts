import type { PedidoDeRelatorio } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoUsuario, type ClienteDoServidor } from './clienteDoServidor.ts';
import { gerarPdfDoHistorico, type LinhaDoRelatorio } from './pdf-da-entrega/relatorioDoHistorico.ts';
import type { ServidorDosRelatorios } from '../relatoriosDoHistorico.ts';
import { relogioDoServidor } from './relogio.ts';

type Evento = {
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

function diaCurto(dia: string): string {
  const [, mes, diaDoMes] = dia.split('-');
  return diaDoMes === undefined || mes === undefined ? dia : `${diaDoMes}/${mes}`;
}

type Cadastro = {
  readonly fazenda: string;
  readonly nomes: ReadonlyMap<string, string>;
  readonly cochos: ReadonlyMap<string, string>;
  readonly pastos: ReadonlyMap<string, { nome: string; retiroId: string | null }>;
  readonly retiros: ReadonlyMap<string, string>;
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
  const [cochos, pastos, retiros, fazenda] = await Promise.all([
    cliente.from('cocho').select('id, pasto_id').eq('fazenda_id', fazendaId),
    cliente.from('pasto').select('id, nome, retiro_id').eq('fazenda_id', fazendaId),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId),
    cliente.from('fazenda').select('nome').eq('id', fazendaId).maybeSingle(),
  ]);
  if (cochos.error !== null || pastos.error !== null || retiros.error !== null) return null;
  if (fazenda.error !== null || fazenda.data === null) return null;
  const resposta =
    consulta === null ? { data: [], error: null } : await cliente.from('usuario').select('id, nome').in('id', consulta);
  const nomes = nomesDaConsulta(consulta, resposta);
  if (nomes === null) return null;
  return {
    fazenda: fazenda.data.nome,
    nomes,
    cochos: new Map(cochos.data.map((linha) => [linha.id, linha.pasto_id])),
    pastos: new Map(pastos.data.map((linha) => [linha.id, { nome: linha.nome, retiroId: linha.retiro_id }])),
    retiros: new Map(retiros.data.map((linha) => [linha.id, linha.nome])),
  } satisfies Cadastro;
}

function temSobra(payload: unknown): boolean {
  const reservatorio = campo(campo(payload, 'detalhes'), 'reservatorio');
  return numeroOuZero(reservatorio, 'sacosAntes') > 0;
}

function desvioDo(payload: unknown): string {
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

function linhaDo(evento: Evento, cadastro: Cadastro): LinhaDoRelatorio {
  const pasto = pastoDoLancamento(evento, cadastro);
  const nomes = nomeDaFazenda(cadastro, pasto);
  const reservatorio = campo(campo(evento.payload, 'detalhes'), 'reservatorio');
  return {
    dia: diaCurto(evento.dia_fato),
    retiro: nomes.retiro,
    pasto: nomes.pasto,
    sacos: numeroOuZero(evento.payload, 'sacos') + numeroOuZero(reservatorio, 'sacosColocados'),
    cocho: textoDoCocho(evento.payload),
    sobra: temSobra(evento.payload) ? 'Sobra' : 'Sem sobra',
    autor: cadastro.nomes.get(evento.autor_id) ?? 'Sem nome',
    envio: evento.situacao === 'aceito' ? 'Enviado' : 'Em revisão',
    desvio: desvioDo(evento.payload),
  };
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
    const pdf = await gerarPdfDoHistorico({
      fazenda: cadastro.fazenda,
      saida: pedido.saida,
      inicio: pedido.inicio,
      fim: pedido.fim,
      geradoEm: new Date(relogioDoServidor.agora()),
      linhas,
    });
    return sucesso({ pdf, linhas: linhas.length });
  };
}
