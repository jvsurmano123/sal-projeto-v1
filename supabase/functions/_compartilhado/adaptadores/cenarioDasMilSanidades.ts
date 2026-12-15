import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { categoriaGarrote } from './cenarioDoD2Contrato.ts';
import { criarCadastro, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';

export const MIL_SANIDADES = {
  cliente: 'd2420000-0000-4000-8000-000000000001',
  fazenda: 'd2420000-0000-4000-8000-000000000002',
  equipe: 'd2420000-0000-4000-8000-000000000003',
  atribuicao: 'd2420000-0000-4000-8000-000000000004',
  documento: 'd2420000-0000-4000-8000-000000000005',
  versao: 'd2420000-0000-4000-8000-000000000006',
  ano: 2026,
  produtos: 84,
  meses: 12,
} as const;

export const ITENS_DAS_MIL_SANIDADES = MIL_SANIDADES.produtos * MIL_SANIDADES.meses;

function idDe(prefixo: string, indice: number): string {
  return `${prefixo}-0000-4000-8000-${String(indice + 1).padStart(12, '0')}`;
}

function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`D2.4.2: ${erro.message}`);
}

async function criarConsultor(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const equipe = await cliente
    .from('equipe_maxima')
    .insert({ id: MIL_SANIDADES.equipe, usuario_id: autor, papel: 'consultor', ativo: true });
  exigir(equipe.error);
  const atribuicao = await cliente.from('atribuicao_cliente').insert({
    id: MIL_SANIDADES.atribuicao,
    cliente_id: MIL_SANIDADES.cliente,
    consultor_id: autor,
    tipo: 'responsavel',
    inicio: '2020-01-01',
  });
  exigir(atribuicao.error);
}

async function criarProdutos(cliente: ClienteDoServidor): Promise<ReadonlyArray<string>> {
  const produtos = Array.from({ length: MIL_SANIDADES.produtos }, (_, indice) => ({
    id: idDe('d2421000', indice),
    fazenda_id: MIL_SANIDADES.fazenda,
    nome: `Vacina ${String(indice + 1)} do contrato D2.4.2`,
    tipo: 'sanidade',
  }));
  exigir((await cliente.from('insumo_fazenda').insert(produtos)).error);
  return produtos.map((produto) => produto.id);
}

function itensDoCalendario(categoriaId: string, produtos: ReadonlyArray<string>) {
  return produtos.flatMap((produtoId, indiceDoProduto) =>
    Array.from({ length: MIL_SANIDADES.meses }, (_, indiceDoMes) => ({
      id: idDe('d2422000', indiceDoProduto * MIL_SANIDADES.meses + indiceDoMes),
      fazenda_id: MIL_SANIDADES.fazenda,
      documento_versao_id: MIL_SANIDADES.versao,
      categoria_id: categoriaId,
      mes: indiceDoMes + 1,
      produto_id: produtoId,
      dose: 5,
      unidade_dose: 'ml',
      obrigatorio: true,
    })),
  );
}

async function criarRascunho(cliente: ClienteDoServidor): Promise<void> {
  const documento = await cliente.from('documento').insert({
    id: MIL_SANIDADES.documento,
    fazenda_id: MIL_SANIDADES.fazenda,
    tipo: 'calendario_sanitario',
    ano: MIL_SANIDADES.ano,
    estado: 'rascunho',
  });
  exigir(documento.error);
  const versao = await cliente.from('documento_versao').insert({
    id: MIL_SANIDADES.versao,
    fazenda_id: MIL_SANIDADES.fazenda,
    documento_id: MIL_SANIDADES.documento,
    numero: 1,
    estado: 'rascunho',
    regra_versao: 'contrato',
  });
  exigir(versao.error);
}

async function publicar(cliente: ClienteDoServidor, autor: string): Promise<void> {
  const versao = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: '2026-01-01',
      publicado_por: autor,
      publicado_em: '2026-12-10T12:00:00.000Z',
    })
    .eq('id', MIL_SANIDADES.versao);
  exigir(versao.error);
  const documento = await cliente
    .from('documento')
    .update({ estado: 'publicado', versao_publicada_id: MIL_SANIDADES.versao })
    .eq('id', MIL_SANIDADES.documento);
  exigir(documento.error);
}

function aplicacoes(itens: ReadonlyArray<{ readonly id: string; readonly mes: number }>, autor: string) {
  return itens.map((item, indice) => {
    const dia = `${String(MIL_SANIDADES.ano)}-${String(item.mes).padStart(2, '0')}-10`;
    return {
      id: idDe('d2423000', indice),
      fazenda_id: MIL_SANIDADES.fazenda,
      tipo: 'aplicacao_sanitaria',
      dia_fato: dia,
      registrado_em: `${dia}T12:00:00.000Z`,
      sincronizado_em: `${dia}T12:00:00.000Z`,
      autor_id: autor,
      origem: 'app_campo',
      payload: { itemId: item.id },
      payload_versao: 1,
      situacao: 'aceito',
      regra_versao: 'contrato',
    };
  });
}

export async function montarFazendaComMilSanidades(cliente: ClienteDoServidor): Promise<void> {
  const categoriaId = await categoriaGarrote(cliente);
  const autor = await criarUsuario(cliente, {
    email: 'd242@contrato.teste',
    nome: 'Autor do contrato D2.4.2',
    tipo: 'maxima',
  });
  await criarCadastro(cliente, {
    cliente: MIL_SANIDADES.cliente,
    fazenda: MIL_SANIDADES.fazenda,
    cpf: '10000000061',
    nome: 'Fazenda grande do contrato D2.4.2',
  });
  await criarConsultor(cliente, autor);
  const produtos = await criarProdutos(cliente);
  await criarRascunho(cliente);
  const itens = itensDoCalendario(categoriaId, produtos);
  exigir((await cliente.from('calendario_sanitario_item').insert(itens)).error);
  await publicar(cliente, autor);
  exigir((await cliente.from('evento').insert(aplicacoes(itens, autor))).error);
}
