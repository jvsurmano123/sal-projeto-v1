import {
  AREAS_DA_SAUDE,
  areasDosIndicadores,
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

export function assinaturaDaSaude(saude: SaudeDoCliente): string {
  return JSON.stringify([
    saude.situacao,
    saude.nota,
    saude.notaSemSatisfacao,
    saude.faixa,
    saude.faixaSemSatisfacao,
    AREAS_DA_SAUDE.map((area) => saude.areas[area]),
    COMPONENTES_DA_SAUDE.map((componente) => saude.componentes[componente] ?? null),
    saude.regraVersao,
  ]);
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
  return calcularSaudeDoCliente({
    hoje,
    primeiroLancamentoEm: fontes.primeiroLancamentoEm,
    notas: notasDaSaude({ fontes, ultimoLancamentoEm, parametros: padrao.parametros, hoje }),
    pesos: padrao.pesos,
    faixas: padrao.faixas,
    areas: areasDosIndicadores(fontes.indicadores),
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
  const gravada = await dependencias.saude.registro.gravar({
    fazendaId: fazenda.id,
    clienteId: fazenda.clienteId,
    calculadoEm: agora,
    assinatura,
    ...saude.valor,
  });
  if (!gravada.ok) return gravada;
  return sucesso(gravada.valor > 0);
}
