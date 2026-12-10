import type { LeitorDoCadastroDoCalendarioSanitario, LeitorDoCadastroDoPlanoDeTratos } from '@central/aplicacao';
import { areaVigenteEmHa, falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDaConsulta, lerResposta } from './respostaDaLeitura.ts';

type LinhaComId = { readonly id: string };

function idsDasLinhas(linhas: ReadonlyArray<LinhaComId>) {
  return sucesso(linhas.map(({ id }) => id));
}

async function lerCategoriasVigentes(cliente: ClienteDoServidor) {
  const versao = await cliente
    .from('padrao_versao_vigente')
    .select('id, numero')
    .eq('tipo', 'categorias')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null) return falha(falhaDaConsulta(versao.status));
  if (versao.data === null) return falha({ codigo: 'falha_no_servidor' } as const);
  const { id, numero } = versao.data;
  const categorias = await cliente
    .from('categoria_animal')
    .select('id')
    .eq('padrao_versao_id', id)
    .eq('tecnica', false);
  return lerResposta(categorias, (linhas) => sucesso({ numero, ids: linhas.map((linha) => linha.id) }));
}

export function criarLeitorDoCadastroDoCalendarioSupabase(
  cliente: ClienteDoServidor,
): LeitorDoCadastroDoCalendarioSanitario {
  return {
    lerCategoriasVigentes: () => lerCategoriasVigentes(cliente),
    lerProdutosSanitarios: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('insumo_fazenda')
          .select('id')
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true)
          .eq('tipo', 'sanidade'),
        idsDasLinhas,
      ),
  };
}

export function criarLeitorDoCadastroDoPlanoDeTratosSupabase(
  cliente: ClienteDoServidor,
): LeitorDoCadastroDoPlanoDeTratos {
  return {
    lerInsumosAtivos: async (fazendaId) =>
      lerResposta(
        await cliente.from('insumo_fazenda').select('id').eq('fazenda_id', fazendaId).eq('ativo', true),
        idsDasLinhas,
      ),
    lerPastosAtivos: async (fazendaId) =>
      lerResposta(
        await cliente
          .from('pasto')
          .select('id, area_oficial_ha, area_calculada_ha, vale_a_calculada')
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true),
        (linhas) =>
          sucesso(
            linhas.map((linha) => ({
              id: linha.id,
              areaOficialHa: areaVigenteEmHa({
                areaOficialHa: linha.area_oficial_ha,
                areaCalculadaHa: linha.area_calculada_ha,
                valeACalculada: linha.vale_a_calculada,
              }),
            })),
          ),
      ),
  };
}
