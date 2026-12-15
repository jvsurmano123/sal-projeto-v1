import {
  condicoesDeAlertaComOPadrao,
  falha,
  npsSemResposta,
  paraDiaDaFazenda,
  podeLembrarDoNps,
  reconciliarAlertasDaFazenda,
  sucesso,
  transferenciaSemResposta,
  trimestreDaFazenda,
  type AcaoParaAlerta,
  type AlertaEsperado,
  type AlertaVigente,
  type DiaDaFazenda,
  type Instante,
  type Resultado,
  type TransferenciaPendenteNoMotor,
  type UltimoLancamentoDoCampo,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { DependenciasDoMotorDeDerivados, FatoDeAvisoGravado, FazendaDoMotor, FontesDosAlertas } from './portas.ts';
import { gravarSaude } from './saudeDoMotor.ts';

export type ComandoDeRecalcularDerivados = { readonly fazendaId: string };

export type ResumoDoRecalculo = {
  readonly fazendaId: string;
  readonly alertasAbertos: number;
  readonly alertasFechados: number;
  readonly fatosRegistrados: number;
};

export type ErroDoRecalculo = FalhaDeConexao | { readonly codigo: 'fazenda_nao_encontrada' };

type ReconciliacaoGravada = {
  readonly abertos: number;
  readonly fechados: number;
};

function resumoVazio(fazendaId: string): ResumoDoRecalculo {
  return { fazendaId, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 };
}

export function criarRecalcularDerivados(dependencias: DependenciasDoMotorDeDerivados) {
  return async function recalcularDerivados({
    fazendaId,
  }: ComandoDeRecalcularDerivados): Promise<Resultado<ResumoDoRecalculo, ErroDoRecalculo>> {
    const lida = await dependencias.fazenda.ler(fazendaId);
    if (!lida.ok) return lida;
    const fazenda = lida.valor;
    if (fazenda === null) return falha({ codigo: 'fazenda_nao_encontrada' });
    if (!fazenda.ativa) return sucesso(resumoVazio(fazendaId));
    const agora = dependencias.relogio.agora();
    const hoje = paraDiaDaFazenda(agora, fazenda.fuso);
    const reconciliacao = await reconciliar({ dependencias, fazenda, agora, hoje });
    if (!reconciliacao.ok) return reconciliacao;
    const fatos = await registrarFatosDoMotor({ dependencias, fazenda, agora, hoje });
    if (!fatos.ok) return fatos;
    const saude = await gravarSaude({ dependencias, fazenda, agora, hoje });
    if (!saude.ok) return saude;
    return sucesso({
      fazendaId,
      alertasAbertos: reconciliacao.valor.abertos,
      alertasFechados: reconciliacao.valor.fechados,
      fatosRegistrados: fatos.valor,
    });
  };
}

type PedidoDoRecalculo = {
  readonly dependencias: DependenciasDoMotorDeDerivados;
  readonly fazenda: FazendaDoMotor;
  readonly agora: Instante;
  readonly hoje: DiaDaFazenda;
};

type EntradasDaReconciliacao = {
  readonly ultimoLancamento: UltimoLancamentoDoCampo;
  readonly acoes: ReadonlyArray<AcaoParaAlerta>;
  readonly existentes: ReadonlyArray<AlertaVigente>;
  readonly fontes: FontesDosAlertas;
};

async function lerParaReconciliar(
  dependencias: DependenciasDoMotorDeDerivados,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<EntradasDaReconciliacao, FalhaDeConexao>> {
  const [ultimo, acoes, existentes, fontes] = await Promise.all([
    dependencias.fazenda.lerUltimoLancamentoEm(fazendaId),
    dependencias.fazenda.lerAcoesAbertas(fazendaId),
    dependencias.alertas.lerAbertos(fazendaId),
    dependencias.fazenda.lerFontesDosAlertas(fazendaId, hoje),
  ]);
  if (!ultimo.ok) return ultimo;
  if (!acoes.ok) return acoes;
  if (!existentes.ok) return existentes;
  if (!fontes.ok) return fontes;
  return sucesso({
    ultimoLancamento: ultimo.valor,
    acoes: acoes.valor,
    existentes: existentes.valor,
    fontes: fontes.valor,
  });
}

async function gravarReconciliacao({
  dependencias,
  fazendaId,
  agora,
  abrir,
  fechar,
}: {
  readonly dependencias: DependenciasDoMotorDeDerivados;
  readonly fazendaId: string;
  readonly agora: Instante;
  readonly abrir: ReadonlyArray<AlertaEsperado>;
  readonly fechar: ReadonlyArray<string>;
}): Promise<Resultado<ReconciliacaoGravada, FalhaDeConexao>> {
  const abertos = abrir.length === 0 ? sucesso(0) : await dependencias.alertas.abrir(fazendaId, agora, abrir);
  if (!abertos.ok) return abertos;
  const fechados = fechar.length === 0 ? sucesso(0) : await dependencias.alertas.fechar(fechar);
  if (!fechados.ok) return fechados;
  return sucesso({ abertos: abertos.valor, fechados: fechados.valor });
}

async function reconciliar({
  dependencias,
  fazenda,
  agora,
  hoje,
}: PedidoDoRecalculo): Promise<Resultado<ReconciliacaoGravada, FalhaDeConexao>> {
  const lidas = await lerParaReconciliar(dependencias, fazenda.id, hoje);
  if (!lidas.ok) return lidas;
  const esperados = condicoesDeAlertaComOPadrao({
    ativa: fazenda.ativa,
    ultimoLancamentoEm: lidas.valor.ultimoLancamento.em,
    temEventos: lidas.valor.ultimoLancamento.temEventos,
    acoes: lidas.valor.acoes,
    hoje,
    agora,
    mortes: lidas.valor.fontes.mortes,
    rebanho: lidas.valor.fontes.rebanho,
    estoques: lidas.valor.fontes.estoques,
    sanidades: lidas.valor.fontes.sanidades,
    categoriasSemPlanoNoPan: lidas.valor.fontes.categoriasSemPlanoNoPan,
    limites: lidas.valor.fontes.limites,
    rotina: lidas.valor.fontes.rotina,
    entregas: lidas.valor.fontes.entregas ?? null,
  });
  const { abrir, fechar } = reconciliarAlertasDaFazenda({ existentes: lidas.valor.existentes, esperados });
  return gravarReconciliacao({ dependencias, fazendaId: fazenda.id, agora, abrir, fechar });
}

function fatosDaTransferencia(
  transferencias: ReadonlyArray<TransferenciaPendenteNoMotor>,
  agora: Instante,
  fazendaId: string,
): ReadonlyArray<FatoDeAvisoGravado> {
  return transferencias.flatMap((pendente) => {
    const fato = transferenciaSemResposta(pendente, agora);
    return fato === null ? [] : [{ ...fato, fazendaId }];
  });
}

async function fatoDoNps({
  dependencias,
  fazenda,
  hoje,
}: Pick<PedidoDoRecalculo, 'dependencias' | 'fazenda' | 'hoje'>): Promise<
  Resultado<FatoDeAvisoGravado | null, FalhaDeConexao>
> {
  const { trimestre, inicio } = trimestreDaFazenda(hoje);
  const cliente = await dependencias.nps.lerCliente(fazenda.clienteId);
  if (!cliente.ok) return cliente;
  const elegivel = podeLembrarDoNps(cliente.valor, inicio);
  if (elegivel === null) return sucesso(null);
  const resposta = await dependencias.nps.temRespostaDoTrimestre(fazenda.clienteId, trimestre);
  if (!resposta.ok) return resposta;
  const fato = npsSemResposta({
    clienteId: fazenda.clienteId,
    trimestre,
    inicioDoTrimestre: inicio,
    hoje,
    resposta: resposta.valor ? 'respondida' : 'sem_resposta',
  });
  return sucesso(fato === null ? null : { ...fato, fazendaId: elegivel.primeiraFazendaId });
}

async function registrarFatosDoMotor({
  dependencias,
  fazenda,
  agora,
  hoje,
}: PedidoDoRecalculo): Promise<Resultado<number, FalhaDeConexao>> {
  const [transferencias, doNps] = await Promise.all([
    dependencias.fazenda.lerTransferenciasPendentes(fazenda.id),
    fatoDoNps({ dependencias, fazenda, hoje }),
  ]);
  if (!transferencias.ok) return transferencias;
  if (!doNps.ok) return doNps;
  const fatos: ReadonlyArray<FatoDeAvisoGravado> = [
    ...fatosDaTransferencia(transferencias.valor, agora, fazenda.id),
    ...(doNps.valor === null ? [] : [doNps.valor]),
  ];
  return fatos.length === 0 ? sucesso(0) : dependencias.fatos.registrar(fatos);
}

export type { DependenciasDoMotorDeDerivados } from './portas.ts';
