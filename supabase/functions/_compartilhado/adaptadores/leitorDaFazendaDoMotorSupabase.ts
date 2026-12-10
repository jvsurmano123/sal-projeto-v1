import type { LeitorDaFazendaDoMotor } from '@central/aplicacao';
import { criarDiaDaFazenda, criarFuso, ErroInterno, falha, paraInstante, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerFontesDosAlertas } from './fontesDosAlertasDoMotorSupabase.ts';

type PrioridadeDaAcao = 'baixa' | 'media' | 'alta';
type SituacaoDaAcao = 'aberta' | 'feita' | 'validada' | 'cancelada';

function diaDaLinha(prazo: string) {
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

async function lerUltimoLancamentoEm(cliente: ClienteDoServidor, fazendaId: string) {
  const { data, error, status } = await cliente
    .from('evento')
    .select('registrado_em')
    .eq('fazenda_id', fazendaId)
    .order('registrado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data === null ? null : paraInstante(Date.parse(data.registrado_em)));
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
      prazo: diaDaLinha(acao.prazo),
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
