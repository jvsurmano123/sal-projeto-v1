import type { RepositorioDaSaude, SaudeGravada } from '@central/aplicacao';
import { AREAS_DA_SAUDE, COMPONENTES_DA_SAUDE, falha, sucesso, type NotasDosComponentes } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const COMPONENTE_SEM_SATISFACAO = 'satisfacao';

function areasEmJson(saude: SaudeGravada) {
  return Object.fromEntries(AREAS_DA_SAUDE.map((area) => [area, saude.areas[area]]));
}

function componentesEmJson(notas: NotasDosComponentes, modo: 'consultor' | 'completa') {
  const componentes =
    modo === 'consultor'
      ? COMPONENTES_DA_SAUDE.filter((componente) => componente !== COMPONENTE_SEM_SATISFACAO)
      : COMPONENTES_DA_SAUDE;
  return Object.fromEntries(
    componentes.flatMap((componente) => {
      const nota = notas[componente];
      return nota === undefined ? [] : [[componente, nota]];
    }),
  );
}

function instanteEmTexto(milissegundos: number): string {
  return new Date(milissegundos).toISOString();
}

async function gravarCompleta(cliente: ClienteDoServidor, saude: SaudeGravada) {
  const { error, status } = await cliente.from('saude_do_cliente_completa').upsert(
    {
      fazenda_id: saude.fazendaId,
      cliente_id: saude.clienteId,
      situacao: saude.situacao,
      nota: saude.nota,
      faixa: saude.faixa,
      areas: areasEmJson(saude),
      componentes: componentesEmJson(saude.componentes, 'completa'),
      regra_versao: saude.regraVersao,
      assinatura: saude.assinatura,
      calculado_em: instanteEmTexto(saude.calculadoEm),
    },
    { onConflict: 'fazenda_id' },
  );
  return error === null ? null : falha(falhaDoSupabase(status));
}

async function gravarConsultor(cliente: ClienteDoServidor, saude: SaudeGravada) {
  const { error, status } = await cliente.from('saude_do_cliente').upsert(
    {
      fazenda_id: saude.fazendaId,
      cliente_id: saude.clienteId,
      situacao: saude.situacao,
      nota_sem_satisfacao: saude.notaSemSatisfacao,
      faixa_sem_satisfacao: saude.faixaSemSatisfacao,
      areas: areasEmJson(saude),
      componentes: componentesEmJson(saude.componentes, 'consultor'),
      regra_versao: saude.regraVersao,
      calculado_em: instanteEmTexto(saude.calculadoEm),
    },
    { onConflict: 'fazenda_id' },
  );
  return error === null ? null : falha(falhaDoSupabase(status));
}

export function criarRepositorioDaSaudeSupabase(cliente: ClienteDoServidor): RepositorioDaSaude {
  return {
    lerAssinatura: async (fazendaId) => {
      const { data, error, status } = await cliente
        .from('saude_do_cliente_completa')
        .select('assinatura')
        .eq('fazenda_id', fazendaId)
        .maybeSingle();
      if (error !== null) return falha(falhaDoSupabase(status));
      return sucesso(data === null ? null : data.assinatura);
    },
    gravar: async (saude) => {
      const consultor = saude.mudouParaOConsultor ? await gravarConsultor(cliente, saude) : null;
      if (consultor !== null) return consultor;
      const completa = await gravarCompleta(cliente, saude);
      if (completa !== null) return completa;
      return sucesso(1);
    },
  };
}
