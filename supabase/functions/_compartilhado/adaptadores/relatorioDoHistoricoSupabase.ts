import type { PedidoDeRelatorio } from '@central/contratos';
import { calcularDesvioDeConsumo, falha, sucesso } from '@central/dominio';
import type { AmbienteDoServidor } from './ambiente.ts';
import { lerCadastro, type Cadastro } from './cadastroDoRelatorio.ts';
import { desviosDosLotes, type Evento } from './desviosDoRelatorio.ts';
import { lerEventosDoRebanhoPaginados } from './eventosDoRebanhoSupabase.ts';
import { criarClienteDoUsuario, type ClienteDoServidor } from './clienteDoServidor.ts';
import { gerarPdfDoHistorico, type LinhaDoRelatorio } from './pdf-da-entrega/relatorioDoHistorico.ts';
import type { ServidorDosRelatorios } from '../relatoriosDoHistorico.ts';

export { consultaDeAutores, nomesDaConsulta } from './cadastroDoRelatorio.ts';
export { desviosDosLotes, type Evento } from './desviosDoRelatorio.ts';
import { relogioDoServidor } from './relogio.ts';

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

const PAGINA_DE_EVENTOS = 1000;

async function lerEventosPaginados(cliente: ClienteDoServidor, pedido: PedidoDeRelatorio) {
  const todos: Evento[] = [];
  for (let de = 0; ; de += PAGINA_DE_EVENTOS) {
    const pagina = await cliente
      .from('distribuicao_valendo')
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
    const eventosDoRebanho = await lerEventosDoRebanhoPaginados(cliente, pedido.fazendaId, pedido.inicio);
    if (eventos === null || eventosDoRebanho === null) return falha({ codigo: 'falha_no_servidor' });
    const autores = [...new Set(eventos.map((evento) => evento.autor_id))];
    const cadastro = await lerCadastro(cliente, pedido.fazendaId, autores);
    if (cadastro === null) return falha({ codigo: 'falha_no_servidor' });
    const linhas = eventos.map((evento) => linhaDo(evento, cadastro));
    const desvios = desviosDosLotes({
      eventos,
      eventosDoRebanho,
      linhas,
      cadastro,
      inicio: pedido.inicio,
      fim: pedido.fim,
    });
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
