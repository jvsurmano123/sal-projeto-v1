import type { EnvioDaGestao } from '@central/aplicacao';
import { esquemaDoConteudoDoPadraoDocumental } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ArtigoConcluido } from '../../funcionalidades/consultor/portas.ts';
import type { ModuloDaTrilha, TrilhaDoConsultor } from '../../funcionalidades/consultor/tipos.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { linhasOuFalha, quemSou } from './leitoresDoConsultorSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

export type LinhasDaTrilha = {
  readonly hoje: string;
  readonly versoes: ReadonlyArray<{
    readonly id: string;
    readonly numero: number;
    readonly vigente_desde: string | null;
    readonly padrao_documento: ReadonlyArray<{ readonly conteudo: unknown }>;
  }>;
  readonly concluidos: ReadonlyArray<{ readonly padrao_versao_id: string; readonly artigo_id: string }>;
};

const TITULO = 'Trilha de formação';

function versaoVigente(linhas: LinhasDaTrilha) {
  return linhas.versoes
    .filter(({ vigente_desde }) => vigente_desde !== null && vigente_desde <= linhas.hoje)
    .toSorted((a, b) => b.numero - a.numero)[0];
}

export function trilhaDasLinhas(linhas: LinhasDaTrilha): Resultado<TrilhaDoConsultor, Falha> {
  const vigente = versaoVigente(linhas);
  if (vigente === undefined) return sucesso({ origem: 'banco', titulo: TITULO, versaoId: null, modulos: [] });
  const lido = esquemaDoConteudoDoPadraoDocumental.safeParse(vigente.padrao_documento[0]?.conteudo);
  if (!lido.success || lido.data.tipo !== 'trilha') return falha({ codigo: 'falha_no_servidor' });
  const feitos = new Set(
    linhas.concluidos
      .filter(({ padrao_versao_id }) => padrao_versao_id === vigente.id)
      .map(({ artigo_id }) => artigo_id),
  );
  const modulos: ReadonlyArray<ModuloDaTrilha> = lido.data.artigos.map((artigo) => ({
    id: artigo.id,
    titulo: artigo.titulo,
    detalhe: `${artigo.trilha} · ${artigo.publico}`,
    situacao: feitos.has(artigo.id) ? 'concluido' : 'novo',
  }));
  return sucesso({ origem: 'banco', titulo: `${TITULO} · v${String(vigente.numero)}`, versaoId: vigente.id, modulos });
}

export async function lerTrilhaSupabase(
  cliente: ClienteSupabase,
  hoje: string,
): Promise<Resultado<TrilhaDoConsultor, Falha>> {
  const eu = await quemSou(cliente);
  if (!eu.ok) return eu;
  const [versoes, concluidos] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('id, numero, vigente_desde, padrao_documento (conteudo)')
      .eq('tipo', 'trilha')
      .eq('estado', 'publicada'),
    cliente.from('progresso_da_trilha').select('padrao_versao_id, artigo_id').eq('usuario_id', eu.valor),
  ]);
  const versoesLidas = linhasOuFalha(versoes);
  if (!versoesLidas.ok) return versoesLidas;
  const concluidosLidos = linhasOuFalha(concluidos);
  if (!concluidosLidos.ok) return concluidosLidos;
  return trilhaDasLinhas({ hoje, versoes: versoesLidas.valor, concluidos: concluidosLidos.valor });
}

export async function concluirArtigoSupabase(cliente: ClienteSupabase, artigo: ArtigoConcluido): EnvioDaGestao {
  const resposta = await cliente.rpc('concluir_artigo_da_trilha', {
    p_versao_id: artigo.versaoId,
    p_artigo_id: artigo.artigoId,
  });
  return resposta.error === null ? sucesso(null) : falha(falhaDaConsulta(resposta.status));
}
