import type { FalhaDeConexao, LeitorDaFazendaDoMotor } from '@central/aplicacao';
import {
  ORIGEM_DO_LANCAMENTO_DO_CAMPO,
  SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO,
  TIPOS_DE_VISITA_DA_MAXIMA,
  contaComoLancamentoDoCampo,
  criarDiaDaFazenda,
  criarFuso,
  ErroInterno,
  falha,
  paraInstante,
  sucesso,
  type Resultado,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerFontesDosAlertas } from './fontesDosAlertasDoMotorSupabase.ts';

type PrioridadeDaAcao = 'baixa' | 'media' | 'alta';
type SituacaoDaAcao = 'aberta' | 'feita' | 'validada' | 'cancelada';

export function diaDoPrazo(prazo: string) {
  const dia = criarDiaDaFazenda(prazo);
  if (!dia.ok) throw new ErroInterno(`ação com prazo fora do calendário: ${prazo}`);
  return dia.valor;
}

function prioridadeDaLinha(prioridade: string): PrioridadeDaAcao {
  if (prioridade === 'baixa' || prioridade === 'media' || prioridade === 'alta') return prioridade;
  throw new ErroInterno(`ação com prioridade desconhecida: ${prioridade}`);
}

function situacaoDaLinha(situacao: string): SituacaoDaAcao {
  if (situacao === 'aberta' || situacao === 'feita' || situacao === 'validada' || situacao === 'cancelada') {
    return situacao;
  }
  throw new ErroInterno(`ação com situação desconhecida: ${situacao}`);
}

async function lerFazenda(cliente: ClienteDoServidor, fazendaId: string) {
  const { data, error, status } = await cliente
    .from('fazenda')
    .select('id, cliente_id, fuso, ativa')
    .eq('id', fazendaId)
    .maybeSingle();
  if (error !== null) return falha(falhaDoSupabase(status));
  if (data === null) return sucesso(null);
  const fuso = criarFuso(data.fuso);
  if (!fuso.ok) throw new ErroInterno(`fazenda com fuso inválido: ${data.fuso}`);
  return sucesso({ id: data.id, clienteId: data.cliente_id, fuso: fuso.valor, ativa: data.ativa });
}

async function lerTemEventos(cliente: ClienteDoServidor, fazendaId: string) {
  const { count, error, status } = await cliente
    .from('evento')
    .select('id', { count: 'exact', head: true })
    .eq('fazenda_id', fazendaId);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso((count ?? 0) > 0);
}

async function lerAutoria(cliente: ClienteDoServidor, fazendaId: string, autores: ReadonlyArray<string>) {
  const vinculos = await cliente
    .from('usuario_fazenda')
    .select('usuario_id')
    .eq('fazenda_id', fazendaId)
    .in('usuario_id', autores);
  if (vinculos.error !== null) return falha(falhaDoSupabase(vinculos.status));
  const usuarios = await cliente.from('usuario').select('id, tipo').in('id', autores);
  if (usuarios.error !== null) return falha(falhaDoSupabase(usuarios.status));
  return sucesso({
    comVinculo: new Set(vinculos.data.map((vinculo) => vinculo.usuario_id)),
    tipoPorAutor: new Map(usuarios.data.map((usuario) => [usuario.id, usuario.tipo])),
  });
}

const PAGINA_CURTA_DO_ULTIMO_LANCAMENTO = 25;

type LinhaDoCampo = {
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly tipo: string;
  readonly situacao: string;
  readonly origem: string;
};

export function tiposQueNaoContamFormatados(): string {
  return `(${TIPOS_DE_VISITA_DA_MAXIMA.map((tipo) => `"${tipo}"`).join(',')})`;
}

async function lerPaginaDoCampo(cliente: ClienteDoServidor, fazendaId: string, deslocamento: number) {
  const { data, error, status } = await cliente
    .from('evento')
    .select('registrado_em, autor_id, tipo, situacao, origem')
    .eq('fazenda_id', fazendaId)
    .eq('origem', ORIGEM_DO_LANCAMENTO_DO_CAMPO)
    .in('situacao', [...SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO])
    .not('tipo', 'in', tiposQueNaoContamFormatados())
    .order('registrado_em', { ascending: false })
    .order('id', { ascending: false })
    .range(deslocamento, deslocamento + PAGINA_CURTA_DO_ULTIMO_LANCAMENTO - 1);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data);
}

export async function primeiroLancamentoQueConta(
  cliente: ClienteDoServidor,
  fazendaId: string,
  linhas: ReadonlyArray<LinhaDoCampo>,
): Promise<Resultado<number | null, FalhaDeConexao>> {
  if (linhas.length === 0) return sucesso(null);
  const autores = [...new Set(linhas.map((linha) => linha.autor_id))];
  const autoria = await lerAutoria(cliente, fazendaId, autores);
  if (!autoria.ok) return autoria;
  const linha = linhas.find((evento) =>
    contaComoLancamentoDoCampo({
      origem: evento.origem,
      tipo: evento.tipo,
      situacao: evento.situacao,
      autorTemVinculoComAFazenda: autoria.valor.comVinculo.has(evento.autor_id),
      autorEhDaEquipeMaxima: autoria.valor.tipoPorAutor.get(evento.autor_id) === 'maxima',
      registradoEm: paraInstante(Date.parse(evento.registrado_em)),
    }),
  );
  if (linha === undefined) return sucesso(null);
  return sucesso(Date.parse(linha.registrado_em));
}

async function lerUltimoLancamentoEm(cliente: ClienteDoServidor, fazendaId: string) {
  const temEventos = await lerTemEventos(cliente, fazendaId);
  if (!temEventos.ok) return temEventos;
  let deslocamento = 0;
  for (;;) {
    const pagina = await lerPaginaDoCampo(cliente, fazendaId, deslocamento);
    if (!pagina.ok) return pagina;
    const achado = await primeiroLancamentoQueConta(cliente, fazendaId, pagina.valor);
    if (!achado.ok) return achado;
    if (achado.valor !== null) return sucesso({ em: paraInstante(achado.valor), temEventos: temEventos.valor });
    if (pagina.valor.length < PAGINA_CURTA_DO_ULTIMO_LANCAMENTO) break;
    deslocamento += PAGINA_CURTA_DO_ULTIMO_LANCAMENTO;
  }
  return sucesso({ em: null, temEventos: temEventos.valor });
}

async function lerAcoesAbertas(cliente: ClienteDoServidor, fazendaId: string) {
  const { data, error, status } = await cliente
    .from('acao_do_plano')
    .select('id, titulo, prazo, prioridade, situacao')
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'aberta')
    .order('prazo');
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.map((acao) => ({
      id: acao.id,
      titulo: acao.titulo,
      prazo: diaDoPrazo(acao.prazo),
      prioridade: prioridadeDaLinha(acao.prioridade),
      situacao: situacaoDaLinha(acao.situacao),
    })),
  );
}

async function lerTransferenciasPendentes(cliente: ClienteDoServidor, fazendaId: string) {
  const { data, error, status } = await cliente
    .from('evento')
    .select('id, sincronizado_em')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'transferencia')
    .eq('situacao', 'aguardando_aprovacao')
    .order('sincronizado_em');
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.map((evento) => ({
      eventoId: evento.id,
      sincronizadoEm: paraInstante(Date.parse(evento.sincronizado_em)),
    })),
  );
}

export function criarLeitorDaFazendaDoMotorSupabase(cliente: ClienteDoServidor): LeitorDaFazendaDoMotor {
  return {
    ler: (fazendaId) => lerFazenda(cliente, fazendaId),
    lerUltimoLancamentoEm: (fazendaId) => lerUltimoLancamentoEm(cliente, fazendaId),
    lerAcoesAbertas: (fazendaId) => lerAcoesAbertas(cliente, fazendaId),
    lerTransferenciasPendentes: (fazendaId) => lerTransferenciasPendentes(cliente, fazendaId),
    lerFontesDosAlertas: (fazendaId, hoje) => lerFontesDosAlertas(cliente, fazendaId, hoje),
  };
}
