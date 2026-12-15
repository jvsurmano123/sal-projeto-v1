import { FREQUENCIAS_DE_VISITA, sucesso, visitasContratadasNoMes, type Resultado } from '@central/dominio';
import type { ConsultorDaEquipe, EquipeDeExemplo } from '../../funcionalidades/gestao-regional/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { todas, type FalhaDaConsultaDaGestao as Falha } from './consultaDaGestao.ts';
import type { LinhasDaRegiao } from './linhasDaRegiao.ts';
import { atribuicoesVigentes, clientesVisiveis } from './regiaoDaGestao.ts';
import { faixaDoCliente, saudesDoCliente } from './saudeDaRegiao.ts';

export type LinhasDosIndicadoresDaEquipe = {
  readonly alertas: ReadonlyArray<{ readonly fazenda_id: string }>;
  readonly contratos: ReadonlyArray<{
    readonly cliente_id: string;
    readonly versao: number;
    readonly situacao: string;
    readonly fazendas: unknown;
  }>;
};

function noVermelho(linhas: LinhasDaRegiao, clienteId: string): boolean {
  return faixaDoCliente(saudesDoCliente(linhas.saudes, clienteId)) === 'vermelho';
}

function frequenciaDe(item: unknown, fazendas: ReadonlySet<string>): number {
  if (typeof item !== 'object' || item === null || !('frequencia' in item) || !('fazendaId' in item)) return 0;
  if (typeof item.fazendaId !== 'string' || !fazendas.has(item.fazendaId)) return 0;
  const frequencia = FREQUENCIAS_DE_VISITA.find((valor) => valor === item.frequencia);
  return frequencia === undefined ? 0 : visitasContratadasNoMes(frequencia);
}

function visitasContratadasDoCliente(
  lidas: LinhasDosIndicadoresDaEquipe,
  fazendas: ReadonlySet<string>,
  clienteId: string,
): number | null {
  const vigente = lidas.contratos
    .filter(({ cliente_id, situacao }) => cliente_id === clienteId && situacao === 'vigente')
    .toSorted((a, b) => b.versao - a.versao)[0];
  if (vigente === undefined || !Array.isArray(vigente.fazendas)) return null;
  return vigente.fazendas.reduce<number>((soma, item) => soma + frequenciaDe(item, fazendas), 0);
}

function clientesDoConsultor(linhas: LinhasDaRegiao, consultorId: string): ReadonlySet<string> {
  return new Set(
    atribuicoesVigentes(linhas)
      .filter(({ consultor_id, tipo }) => consultor_id === consultorId && tipo === 'responsavel')
      .map(({ cliente_id }) => cliente_id),
  );
}

function comIndicadores(
  linhas: LinhasDaRegiao,
  lidas: LinhasDosIndicadoresDaEquipe,
  consultor: ConsultorDaEquipe,
): ConsultorDaEquipe {
  const clientes = clientesDoConsultor(linhas, consultor.id);
  const fazendas = new Set(
    linhas.fazendas.filter(({ cliente_id }) => clientes.has(cliente_id)).map(({ id }) => id),
  );
  const contratadas = [...clientes].map((id) => visitasContratadasDoCliente(lidas, fazendas, id));
  const semContrato = contratadas.length === 0 || contratadas.some((valor) => valor === null);
  return {
    ...consultor,
    visitasContratadas: semContrato ? null : contratadas.reduce<number>((soma, valor) => soma + (valor ?? 0), 0),
    alertas: lidas.alertas.filter(({ fazenda_id }) => fazendas.has(fazenda_id)).length,
    clientesNoVermelho: [...clientes].filter((id) => noVermelho(linhas, id)).length,
  };
}

export function equipeComIndicadores(
  equipe: EquipeDeExemplo,
  linhas: LinhasDaRegiao,
  lidas: LinhasDosIndicadoresDaEquipe,
): EquipeDeExemplo {
  return {
    ...equipe,
    clientesNoVermelho: clientesVisiveis(linhas).filter(({ id }) => noVermelho(linhas, id)).length,
    consultores: equipe.consultores.map((consultor) => comIndicadores(linhas, lidas, consultor)),
  };
}

export async function lerIndicadoresDaEquipe(
  cliente: ClienteSupabase,
): Promise<Resultado<LinhasDosIndicadoresDaEquipe, Falha>> {
  const [alertas, contratos] = await Promise.all([
    todas<{ readonly fazenda_id: string }>(
      cliente.from('alerta_da_fazenda').select('fazenda_id').eq('situacao', 'aberto'),
    ),
    todas(cliente.from('contrato').select('cliente_id, versao, situacao, fazendas')),
  ]);
  if (!alertas.ok) return alertas;
  if (!contratos.ok) return contratos;
  return sucesso({ alertas: alertas.valor, contratos: contratos.valor });
}
