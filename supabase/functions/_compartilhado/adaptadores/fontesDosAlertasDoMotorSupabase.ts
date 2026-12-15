import type { FalhaDeConexao, FontesDosAlertas } from '@central/aplicacao';
import {
  sucesso,
  type DiaDaFazenda,
  type EstoqueParaAlerta,
  type MorteParaAlerta,
  type Resultado,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { anoDe, mesDe } from './apoioDosAlertasDoMotorSupabase.ts';
import { lerCategoriasSemPlanoNoPan } from './categoriasDoPanDoMotorSupabase.ts';
import { lerEstoques } from './estoquesDoMotorSupabase.ts';
import { lerEntregas } from './entregasDoMotorSupabase.ts';
import { lerLimites, type LimitesLidos } from './limitesDoMotorSupabase.ts';
import { lerMortes, lerRebanho } from './mortesDoMotorSupabase.ts';
import { lerRotina } from './rotinaDoMotorSupabase.ts';
import { lerSanidades } from './sanidadesDoMotorSupabase.ts';

const SEM_MORTES: ReadonlyArray<MorteParaAlerta> = [];
const SEM_ESTOQUES: ReadonlyArray<EstoqueParaAlerta> = [];

type MortesERebanho = {
  readonly mortes: ReadonlyArray<MorteParaAlerta>;
  readonly rebanho: number;
};

async function carregarMortesERebanho({
  cliente,
  fazendaId,
  hoje,
  limites,
}: {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly hoje: DiaDaFazenda;
  readonly limites: FontesDosAlertas['limites'];
}): Promise<Resultado<MortesERebanho, FalhaDeConexao>> {
  if (limites === null) return sucesso({ mortes: SEM_MORTES, rebanho: 0 });
  const [mortes, rebanho] = await Promise.all([
    lerMortes({ cliente, fazendaId, hoje, janelaDias: limites.mortalidade.janelaDias }),
    lerRebanho(cliente, fazendaId),
  ]);
  if (!mortes.ok) return mortes;
  if (!rebanho.ok) return rebanho;
  return sucesso({ mortes: mortes.valor, rebanho: rebanho.valor });
}

function carregarEstoques({
  cliente,
  fazendaId,
  hoje,
  limites,
}: {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly hoje: DiaDaFazenda;
  readonly limites: FontesDosAlertas['limites'];
}): Promise<Resultado<ReadonlyArray<EstoqueParaAlerta>, FalhaDeConexao>> {
  return limites === null ? Promise.resolve(sucesso(SEM_ESTOQUES)) : lerEstoques(cliente, fazendaId, hoje);
}

async function carregarRotinaEEntregas({
  cliente,
  fazendaId,
  hoje,
  limites,
}: {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly hoje: DiaDaFazenda;
  readonly limites: LimitesLidos;
}): Promise<Resultado<Pick<FontesDosAlertas, 'rotina' | 'entregas'>, FalhaDeConexao>> {
  const [rotina, entregas] = await Promise.all([
    lerRotina(cliente, fazendaId, limites.rotina),
    lerEntregas({ cliente, fazendaId, hoje, prazos: limites.prazos }),
  ]);
  if (!rotina.ok) return rotina;
  if (!entregas.ok) return entregas;
  return sucesso({ rotina: rotina.valor, entregas: entregas.valor });
}

export async function lerFontesDosAlertas(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<FontesDosAlertas, FalhaDeConexao>> {
  const limites = await lerLimites(cliente, fazendaId);
  if (!limites.ok) return limites;
  const [mortesERebanho, estoques, sanidades, categorias, rotinaEEntregas] = await Promise.all([
    carregarMortesERebanho({ cliente, fazendaId, hoje, limites: limites.valor.alertas }),
    carregarEstoques({ cliente, fazendaId, hoje, limites: limites.valor.alertas }),
    lerSanidades(cliente, fazendaId, anoDe(hoje)),
    lerCategoriasSemPlanoNoPan({ cliente, fazendaId, ano: anoDe(hoje), mes: mesDe(hoje) }),
    carregarRotinaEEntregas({ cliente, fazendaId, hoje, limites: limites.valor }),
  ]);
  if (!mortesERebanho.ok) return mortesERebanho;
  if (!estoques.ok) return estoques;
  if (!sanidades.ok) return sanidades;
  if (!categorias.ok) return categorias;
  if (!rotinaEEntregas.ok) return rotinaEEntregas;
  return sucesso({
    mortes: mortesERebanho.valor.mortes,
    rebanho: mortesERebanho.valor.rebanho,
    estoques: estoques.valor,
    sanidades: sanidades.valor,
    categoriasSemPlanoNoPan: categorias.valor,
    limites: limites.valor.alertas,
    ...rotinaEEntregas.valor,
  });
}
