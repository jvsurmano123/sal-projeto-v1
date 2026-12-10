import type { DadosDoPlanoTaticoDaTelaDePlanos, EntradaDaTelaDePlanos, Relogio } from '@central/aplicacao';
import { falha, type Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { PlanoTaticoDaFazenda, SistemaDoPlano } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { criarLeitorDoFuso } from '../nucleo/cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from '../nucleo/leituraDoDia.ts';
import { criarLeitorDoPlanoTatico } from '../nucleo/leitorDoPlanoTatico.ts';
import { diaCurto } from './formatos.ts';

function cabecasPlanejadas(entradas: ReadonlyArray<EntradaDaTelaDePlanos>): number {
  return entradas
    .filter((entrada) => entrada.situacao !== 'cancelada')
    .reduce((total, entrada) => total + entrada.cabecas, 0);
}

function cabecasRealizadas(entradas: ReadonlyArray<EntradaDaTelaDePlanos>): number {
  return entradas.reduce(
    (total, entrada) => total + (entrada.cabecasReais ?? (entrada.situacao === 'realizada' ? entrada.cabecas : 0)),
    0,
  );
}

function proximaEtapa(entradas: ReadonlyArray<EntradaDaTelaDePlanos>, hoje: string): string {
  const proxima = entradas
    .filter((entrada) => entrada.situacao === 'planejada' && entrada.data >= hoje)
    .toSorted((a, b) => a.data.localeCompare(b.data))[0];
  return proxima === undefined
    ? 'Sem entrada planejada'
    : `Entrada em ${diaCurto(proxima.data)} · ${String(proxima.cabecas)} cab`;
}

function sistemaDoPlano(
  sistema: DadosDoPlanoTaticoDaTelaDePlanos['sistemas'][number],
  entradas: ReadonlyArray<EntradaDaTelaDePlanos>,
  hoje: string,
): SistemaDoPlano {
  return {
    id: sistema.id,
    nome: sistema.nome,
    planejado: cabecasPlanejadas(entradas),
    realizado: cabecasRealizadas(entradas),
    proximaEtapa: proximaEtapa(entradas, hoje),
  };
}

export function planoTaticoDaFazenda(
  planoDaTela: DadosDoPlanoTaticoDaTelaDePlanos,
  hoje: string,
): PlanoTaticoDaFazenda {
  const sistemas: ReadonlyArray<SistemaDoPlano> = planoDaTela.sistemas.map((sistema) =>
    sistemaDoPlano(
      sistema,
      planoDaTela.entradas.filter((entrada) => entrada.sistemaId === sistema.id),
      hoje,
    ),
  );
  return { vigencia: planoDaTela.periodo, sistemas };
}

export function criarLeitorDoPlanoTaticoDaFazenda(cliente: ClienteSupabase, relogio: Relogio) {
  const lerPlano = criarLeitorDoPlanoTatico({ cliente, relogio });
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Promise<Resultado<PlanoTaticoDaFazenda, ErroDeExemplo>> => {
    const hoje = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hoje === null) return falha({ codigo: 'falha_no_servidor' });
    const lido = await lerPlano(fazendaId);
    return lido.ok ? { ok: true, valor: planoTaticoDaFazenda(lido.valor.conteudo, hoje) } : falha(lido.erro);
  };
}
