import {
  aplicarAjustesDosPrazos,
  criarDiaDaFazenda,
  entregasDoMes,
  falha,
  prazosDasEntregasDoPadrao,
  sucesso,
  type DiaDaFazenda,
  type EntregaDoMes,
  type FazendaParaEntregasDoMes,
  type PrazosDasEntregas,
  type Resultado,
} from '@central/dominio';
import { z } from 'zod';
import type { ConsultorDaEquipe, EquipeDeExemplo } from '../../funcionalidades/gestao-regional/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import type { FalhaDaConsultaDaGestao as Falha } from './consultaDaGestao.ts';
import type { LinhasDaRegiao } from './linhasDaRegiao.ts';
import { atribuicoesVigentes } from './regiaoDaGestao.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const DIAS_LIDOS_PARA_TRAS = 180;
const MS_POR_DIA = 86_400_000;

const esquemaDasEntregas = z.object({
  contratos: z.array(z.object({ fazenda_id: z.string().nullable(), inicio: z.string() })),
  ajustes: z.array(z.object({ fazenda_id: z.string(), chave: z.string(), valor: z.number() })),
  visitas: z.array(
    z.object({
      visita_id: z.string(),
      fazenda_id: z.string(),
      consultor_id: z.string(),
      dia: z.string(),
      relatorio_entregue_em: z.string().nullable(),
    }),
  ),
  fechamentos: z.array(z.object({ fazenda_id: z.string(), mes: z.string(), publicado_em: z.string().nullable() })),
  pans: z.array(z.object({ fazenda_id: z.string(), ano: z.number().int(), entregue_em: z.string().nullable() })),
});

export type LinhasDasEntregas = z.infer<typeof esquemaDasEntregas> & { readonly prazos: PrazosDasEntregas | null };

export const SEM_ENTREGAS: LinhasDasEntregas = {
  prazos: null,
  contratos: [],
  ajustes: [],
  visitas: [],
  fechamentos: [],
  pans: [],
};

function dia(valor: string | null): DiaDaFazenda | null {
  if (valor === null) return null;
  const lido = criarDiaDaFazenda(valor.slice(0, 10));
  return lido.ok ? lido.valor : null;
}

function inicioDoContrato(lidas: LinhasDasEntregas, fazendaId: string): DiaDaFazenda | null {
  const inicios = lidas.contratos.filter(({ fazenda_id }) => fazenda_id === fazendaId).map(({ inicio }) => inicio);
  return dia(inicios.toSorted().at(-1) ?? null);
}

function fazendaParaEntregas(
  lidas: LinhasDasEntregas,
  prazos: PrazosDasEntregas,
  fazendaId: string,
): FazendaParaEntregasDoMes {
  const ajustes = Object.fromEntries(
    lidas.ajustes.filter(({ fazenda_id }) => fazenda_id === fazendaId).map(({ chave, valor }) => [chave, valor]),
  );
  return {
    fazendaId,
    prazos: aplicarAjustesDosPrazos(prazos, ajustes) ?? prazos,
    inicioDoContrato: inicioDoContrato(lidas, fazendaId),
    visitas: lidas.visitas.flatMap((visita) => {
      const quando = dia(visita.dia);
      return visita.fazenda_id !== fazendaId || quando === null
        ? []
        : [
            {
              visitaId: visita.visita_id,
              consultorId: visita.consultor_id,
              dia: quando,
              entregueEm: dia(visita.relatorio_entregue_em),
            },
          ];
    }),
    fechamentos: lidas.fechamentos
      .filter(({ fazenda_id }) => fazenda_id === fazendaId)
      .map(({ mes, publicado_em }) => ({ mes, entregueEm: dia(publicado_em) })),
    pans: lidas.pans
      .filter(({ fazenda_id }) => fazenda_id === fazendaId)
      .map(({ ano, entregue_em }) => ({ ano, entregueEm: dia(entregue_em) })),
  };
}

function doConsultor(linhas: LinhasDaRegiao, entregas: ReadonlyArray<EntregaDoMes>, consultorId: string) {
  const clientes = new Set(
    atribuicoesVigentes(linhas)
      .filter(({ consultor_id, tipo }) => consultor_id === consultorId && tipo === 'responsavel')
      .map(({ cliente_id }) => cliente_id),
  );
  const fazendas = new Set(linhas.fazendas.filter(({ cliente_id }) => clientes.has(cliente_id)).map(({ id }) => id));
  return entregas.filter((entrega) =>
    entrega.consultorId === null ? fazendas.has(entrega.fazendaId) : entrega.consultorId === consultorId,
  );
}

function comEntregas(linhas: LinhasDaRegiao, entregas: ReadonlyArray<EntregaDoMes>, consultor: ConsultorDaEquipe) {
  const dele = doConsultor(linhas, entregas, consultor.id);
  return {
    ...consultor,
    entregasPrevistas: dele.filter(({ prevista }) => prevista).length,
    entregasVencidas: dele.filter(({ vencida }) => vencida).length,
    entregasEmDia: dele.filter(({ vencida, emDia }) => vencida && emDia).length,
    entregasAVencer: dele.filter(({ aVencer }) => aVencer).length,
  };
}

export function equipeComEntregas(
  equipe: EquipeDeExemplo,
  linhas: LinhasDaRegiao,
  lidas: LinhasDasEntregas,
): EquipeDeExemplo {
  const { prazos } = lidas;
  if (prazos === null) return equipe;
  const doHoje = dia(linhas.hoje);
  if (doHoje === null) return equipe;
  const entregas = entregasDoMes({
    fazendas: linhas.fazendas.map(({ id }) => fazendaParaEntregas(lidas, prazos, id)),
    hoje: doHoje,
  });
  const consultores = equipe.consultores.map((consultor) => comEntregas(linhas, entregas, consultor));
  const vencidas = consultores.reduce((soma, { entregasVencidas }) => soma + entregasVencidas, 0);
  const emDia = consultores.reduce((soma, { entregasEmDia }) => soma + entregasEmDia, 0);
  return {
    ...equipe,
    entregasAlvo: null,
    entregasPercentual: vencidas === 0 ? null : Math.round((emDia / vencidas) * 100),
    consultores,
  };
}

async function lerPrazos(cliente: ClienteSupabase): Promise<Resultado<PrazosDasEntregas | null, Falha>> {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'alertas').maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  if (versao.data === null) return sucesso(null);
  const documento = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.data.id)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  return sucesso(prazosDasEntregasDoPadrao(documento.data?.conteudo));
}

export async function lerEntregasDaRegiao(
  cliente: ClienteSupabase,
  hoje: string,
): Promise<Resultado<LinhasDasEntregas, Falha>> {
  const desde = new Date(Date.parse(hoje) - DIAS_LIDOS_PARA_TRAS * MS_POR_DIA).toISOString().slice(0, 10);
  const [prazos, lidas] = await Promise.all([
    lerPrazos(cliente),
    cliente.rpc('entregas_da_regiao', { p_desde: desde }),
  ]);
  if (!prazos.ok) return prazos;
  if (prazos.valor === null) return sucesso(SEM_ENTREGAS);
  if (lidas.error !== null) return falha(falhaDaConsulta(lidas.status));
  const lido = esquemaDasEntregas.safeParse(lidas.data);
  if (!lido.success) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ ...lido.data, prazos: prazos.valor });
}
