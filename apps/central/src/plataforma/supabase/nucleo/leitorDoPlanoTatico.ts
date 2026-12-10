import type {
  CategoriaDoPlanoDaTelaDePlanos,
  DadosDaTela,
  DadosDoPlanoTaticoDaTelaDePlanos,
  Leitura,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import {
  montarPlanoTaticoDaTela,
  planoVazioDaTela,
  type GiroDoPlano,
  type LinhaDaVersaoDoPlano,
} from './planoTaticoDaTela.ts';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: import('@central/aplicacao').Relogio };

type LinhaDoDocumento = {
  readonly id: string;
  readonly revisao: number;
  readonly versao_publicada_id: string | null;
  readonly documento_versao?: ReadonlyArray<LinhaDaVersaoDoPlano>;
};

async function lerCategorias(cliente: ClienteSupabase) {
  const resposta = await cliente
    .from('categoria_animal_vigente')
    .select('id, codigo, nome, tecnica')
    .eq('tecnica', false)
    .order('ordem');
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  return sucesso<ReadonlyArray<CategoriaDoPlanoDaTelaDePlanos>>(
    resposta.data.map((linha) => ({ id: linha.id, codigo: linha.codigo, nome: linha.nome })),
  );
}

async function lerGiros(cliente: ClienteSupabase, fazendaId: string, ano: number): Promise<ReadonlyArray<GiroDoPlano>> {
  const resposta = await cliente.rpc('giros_do_plano_tatico', { p_fazenda_id: fazendaId, p_ano: ano });
  if (resposta.error !== null) return [];
  return resposta.data;
}

export function criarLeitorDoPlanoTatico({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoPlanoTaticoDaTelaDePlanos>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const ano = Number(hojeIso.slice(0, 4));
    const [lido, categorias, giros] = await Promise.all([
      cliente
        .from('documento')
        .select(
          'id, revisao, versao_publicada_id, documento_versao!documento_versao_documento_id_fk (id, numero, estado, vigente_desde, entrada)',
        )
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'plano_tatico')
        .eq('ano', ano)
        .order('criado_em', { ascending: false })
        .limit(1)
        .maybeSingle(),
      lerCategorias(cliente),
      lerGiros(cliente, fazendaId, ano),
    ]);
    if (lido.error !== null) return falha(falhaDaConsulta(lido.status));
    if (!categorias.ok) return categorias;
    if (lido.data === null) return sucesso({ origem: 'real', conteudo: planoVazioDaTela(ano, categorias.valor) });
    const documento: LinhaDoDocumento = lido.data;
    const versions = documento.documento_versao ?? [];
    const publicada = versions.filter((versao) => versao.estado === 'publicada').sort((a, b) => b.numero - a.numero)[0];
    const conteudo = versions.find((versao) => versao.estado !== 'publicada') ?? publicada;
    if (conteudo === undefined) return sucesso({ origem: 'real', conteudo: planoVazioDaTela(ano, categorias.valor) });
    return sucesso({
      origem: 'real',
      conteudo: montarPlanoTaticoDaTela({
        ano,
        revisao: documento.revisao,
        categorias: categorias.valor,
        versions,
        giros,
        publicada,
        conteudo: conteudo.entrada,
      }),
    });
  };
}
