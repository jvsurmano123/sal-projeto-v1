import {
  AREAS_DA_SAUDE,
  areasDaSaude,
  calcularSaudeDoCliente,
  COMPONENTES_DA_SAUDE,
  notasDosComponentes,
  paraDiaDaFazenda,
  sucesso,
  type DiaDaFazenda,
  type Instante,
  type NotasDosComponentes,
  type PadraoDaSaude,
  type ParametrosDaSaude,
  type Resultado,
  type SaudeDoCliente,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { DependenciasDoMotorDeDerivados, FazendaDoMotor, FontesDaSaude } from './portas.ts';

export type PedidoDaSaude = {
  readonly dependencias: DependenciasDoMotorDeDerivados;
  readonly fazenda: FazendaDoMotor;
  readonly agora: Instante;
  readonly hoje: DiaDaFazenda;
};

const COMPONENTE_DA_SATISFACAO = 'satisfacao';

function assinaturaDoConsultor(saude: SaudeDoCliente): string {
  return JSON.stringify([
    saude.situacao,
    saude.notaSemSatisfacao,
    saude.faixaSemSatisfacao,
    AREAS_DA_SAUDE.map((area) => saude.areas[area]),
    COMPONENTES_DA_SAUDE.filter((componente) => componente !== COMPONENTE_DA_SATISFACAO).map(
      (componente) => saude.componentes[componente] ?? null,
    ),
    saude.regraVersao,
  ]);
}

export function assinaturaDaSaude(saude: SaudeDoCliente): string {
  return JSON.stringify({
    consultor: assinaturaDoConsultor(saude),
    completa: [saude.nota, saude.faixa, saude.componentes[COMPONENTE_DA_SATISFACAO] ?? null],
  });
}

export function parteDoConsultor(assinatura: string | null): string | null {
  if (assinatura === null) return null;
  try {
    const lida: unknown = JSON.parse(assinatura);
    if (typeof lida !== 'object' || lida === null || !('consultor' in lida)) return null;
    return typeof lida.consultor === 'string' ? lida.consultor : null;
  } catch {
    return null;
  }
}

function notasDaSaude({
  fontes,
  ultimoLancamentoEm,
  parametros,
  hoje,
}: {
  readonly fontes: FontesDaSaude;
  readonly ultimoLancamentoEm: DiaDaFazenda | null;
  readonly parametros: ParametrosDaSaude;
  readonly hoje: DiaDaFazenda;
}): NotasDosComponentes {
  return notasDosComponentes({
    hoje,
    ultimoLancamentoEm,
    alertas: fontes.alertasAbertos,
    acoesAbertas: fontes.acoesAbertas,
    indicadores: fontes.indicadores,
    notaDoNps: fontes.notaDoNps,
    parametros,
  });
}

async function saudeDoPedido({
  dependencias,
  fazenda,
  hoje,
}: Pick<PedidoDaSaude, 'dependencias' | 'fazenda' | 'hoje'>): Promise<Resultado<SaudeDoCliente, FalhaDeConexao>> {
  const padrao = await dependencias.saude.fonte.lerPadrao();
  if (!padrao.ok) return padrao;
  const [fontes, ultimo] = await Promise.all([
    dependencias.saude.fonte.lerFontes(fazenda, hoje),
    dependencias.fazenda.lerUltimoLancamentoEm(fazenda.id),
  ]);
  if (!fontes.ok) return fontes;
  if (!ultimo.ok) return ultimo;
  const ultimoDia = ultimo.valor.em === null ? null : paraDiaDaFazenda(ultimo.valor.em, fazenda.fuso);
  return sucesso(calculada({ fontes: fontes.valor, ultimoLancamentoEm: ultimoDia, padrao: padrao.valor, hoje }));
}

function calculada({
  fontes,
  ultimoLancamentoEm,
  padrao,
  hoje,
}: {
  readonly fontes: FontesDaSaude;
  readonly ultimoLancamentoEm: DiaDaFazenda | null;
  readonly padrao: PadraoDaSaude;
  readonly hoje: DiaDaFazenda;
}): SaudeDoCliente {
  const notas = notasDaSaude({ fontes, ultimoLancamentoEm, parametros: padrao.parametros, hoje });
  return calcularSaudeDoCliente({
    hoje,
    primeiroLancamentoEm: fontes.primeiroLancamentoEm,
    notas,
    pesos: padrao.pesos,
    faixas: padrao.faixas,
    areas: areasDaSaude(fontes.indicadores, notas.rotina, padrao.faixas),
  });
}

export async function gravarSaude({
  dependencias,
  fazenda,
  agora,
  hoje,
}: PedidoDaSaude): Promise<Resultado<boolean, FalhaDeConexao>> {
  const saude = await saudeDoPedido({ dependencias, fazenda, hoje });
  if (!saude.ok) return saude;
  const assinatura = assinaturaDaSaude(saude.valor);
  const atual = await dependencias.saude.registro.lerAssinatura(fazenda.id);
  if (!atual.ok) return atual;
  if (atual.valor === assinatura) return sucesso(false);
  const consultor = parteDoConsultor(assinatura);
  const gravada = await dependencias.saude.registro.gravar({
    fazendaId: fazenda.id,
    clienteId: fazenda.clienteId,
    calculadoEm: agora,
    assinatura,
    mudouParaOConsultor: consultor !== parteDoConsultor(atual.valor),
    ...saude.valor,
  });
  if (!gravada.ok) return gravada;
  return sucesso(gravada.valor > 0);
}
