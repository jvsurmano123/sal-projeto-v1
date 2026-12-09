import type { FalhaDeConexao, FontesDosAlertas } from '@central/aplicacao';
import { sucesso, type DiaDaFazenda, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { anoDe, mesDe } from './apoioDosAlertasDoMotorSupabase.ts';
import { lerCategoriasSemPlanoNoPan } from './categoriasDoPanDoMotorSupabase.ts';
import { lerEstoques } from './estoquesDoMotorSupabase.ts';
import { lerLimites } from './limitesDoMotorSupabase.ts';
import { lerMortes, lerRebanho } from './mortesDoMotorSupabase.ts';
import { lerSanidades } from './sanidadesDoMotorSupabase.ts';

export async function lerFontesDosAlertas(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<FontesDosAlertas, FalhaDeConexao>> {
  const ano = anoDe(hoje);
  const [mortes, rebanho, estoques, sanidades, categorias, limites] = await Promise.all([
    lerMortes(cliente, fazendaId, hoje),
    lerRebanho(cliente, fazendaId),
    lerEstoques(cliente, fazendaId, hoje),
    lerSanidades(cliente, fazendaId, ano),
    lerCategoriasSemPlanoNoPan({ cliente, fazendaId, ano, mes: mesDe(hoje) }),
    lerLimites(cliente, fazendaId),
  ]);
  if (!mortes.ok) return mortes;
  if (!rebanho.ok) return rebanho;
  if (!estoques.ok) return estoques;
  if (!sanidades.ok) return sanidades;
  if (!categorias.ok) return categorias;
  if (!limites.ok) return limites;
  return sucesso({
    mortes: mortes.valor,
    rebanho: rebanho.valor,
    estoques: estoques.valor,
    sanidades: sanidades.valor,
    categoriasSemPlanoNoPan: categorias.valor,
    limites: limites.valor,
  });
}
