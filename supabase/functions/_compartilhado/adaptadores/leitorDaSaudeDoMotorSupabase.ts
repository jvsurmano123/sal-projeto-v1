import type { FalhaDeConexao, FazendaDoMotor, FontesDaSaude, LeitorDaSaudeDoMotor } from '@central/aplicacao';
import {
  ORIGEM_DO_LANCAMENTO_DO_CAMPO,
  PADRAO_DA_SAUDE_INICIAL,
  SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO,
  falha,
  padraoDaSaudeDeConteudo,
  paraDiaDaFazenda,
  paraInstante,
  sucesso,
  type AlertaAbertoParaSaude,
  type DiaDaFazenda,
  type PadraoDaSaude,
  type Resultado,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerIndicadoresDaSaude } from './metasDaSaudeSupabase.ts';
import {
  diaDoPrazo,
  primeiroLancamentoQueConta,
  tiposQueNaoContamFormatados,
} from './leitorDaFazendaDoMotorSupabase.ts';

const PRIMEIRA_PAGINA = 25;
const NOTA_DO_ALERTA: Readonly<Record<string, AlertaAbertoParaSaude['gravidade']>> = {
  critico: 'critico',
  atencao: 'atencao',
};

async function lerPadrao(cliente: ClienteDoServidor): Promise<Resultado<PadraoDaSaude, FalhaDeConexao>> {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'saude').maybeSingle();
  if (versao.error !== null) return falha(falhaDoSupabase(versao.status));
  if (versao.data === null) return sucesso(PADRAO_DA_SAUDE_INICIAL);
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDoSupabase(documento.status));
  return sucesso(padraoDaSaudeDeConteudo(documento.data?.conteudo) ?? PADRAO_DA_SAUDE_INICIAL);
}

async function lerAlertasAbertos(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<ReadonlyArray<AlertaAbertoParaSaude>, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('alerta_da_fazenda')
    .select('gravidade')
    .eq('fazenda_id', fazendaId)
    .neq('situacao', 'fechado');
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.flatMap(({ gravidade }) => {
      const conhecida = NOTA_DO_ALERTA[gravidade];
      return conhecida === undefined ? [] : [{ gravidade: conhecida }];
    }),
  );
}

async function lerAcoesAbertas(cliente: ClienteDoServidor, fazendaId: string) {
  const { data, error, status } = await cliente
    .from('acao_do_plano')
    .select('prazo')
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'aberta');
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data.map(({ prazo }) => ({ prazo: diaDoPrazo(prazo) })));
}

async function lerPrimeiroLancamentoEm(
  cliente: ClienteDoServidor,
  fazenda: FazendaDoMotor,
): Promise<Resultado<DiaDaFazenda | null, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('evento')
    .select('registrado_em, autor_id, tipo, situacao, origem')
    .eq('fazenda_id', fazenda.id)
    .eq('origem', ORIGEM_DO_LANCAMENTO_DO_CAMPO)
    .in('situacao', [...SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO])
    .not('tipo', 'in', tiposQueNaoContamFormatados())
    .order('registrado_em', { ascending: true })
    .order('id', { ascending: true })
    .limit(PRIMEIRA_PAGINA);
  if (error !== null) return falha(falhaDoSupabase(status));
  const primeiro = await primeiroLancamentoQueConta(cliente, fazenda.id, data);
  if (!primeiro.ok) return primeiro;
  if (primeiro.valor === null) return sucesso(null);
  return sucesso(paraDiaDaFazenda(paraInstante(primeiro.valor), fazenda.fuso));
}

async function lerNotaDoNps(cliente: ClienteDoServidor, clienteId: string) {
  const { data, error, status } = await cliente
    .from('resposta_de_satisfacao')
    .select('nota')
    .eq('cliente_id', clienteId)
    .order('respondido_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data === null ? null : data.nota);
}

export function criarLeitorDaSaudeDoMotorSupabase(cliente: ClienteDoServidor): LeitorDaSaudeDoMotor {
  return {
    lerPadrao: () => lerPadrao(cliente),
    lerFontes: async (fazenda, hoje) => {
      const [alertas, acoes, primeiro, notaDoNps, indicadores] = await Promise.all([
        lerAlertasAbertos(cliente, fazenda.id),
        lerAcoesAbertas(cliente, fazenda.id),
        lerPrimeiroLancamentoEm(cliente, fazenda),
        lerNotaDoNps(cliente, fazenda.clienteId),
        lerIndicadoresDaSaude(cliente, fazenda.id, hoje),
      ]);
      if (!alertas.ok) return alertas;
      if (!acoes.ok) return acoes;
      if (!primeiro.ok) return primeiro;
      if (!notaDoNps.ok) return notaDoNps;
      if (!indicadores.ok) return indicadores;
      const fontes: FontesDaSaude = {
        primeiroLancamentoEm: primeiro.valor,
        alertasAbertos: alertas.valor,
        acoesAbertas: acoes.valor,
        indicadores: indicadores.valor,
        notaDoNps: notaDoNps.valor,
      };
      return sucesso(fontes);
    },
  };
}
