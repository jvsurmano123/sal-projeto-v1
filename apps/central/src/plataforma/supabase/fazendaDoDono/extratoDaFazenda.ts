import { esquemaDoExtratoDeDespesas } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type {
  ExtratoDeDespesas,
  ItemDoExtratoDeDespesas,
} from '../../../funcionalidades/fazenda-do-dono/tiposDasDespesas.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from '../nucleo/chamarFuncao.ts';
import { diaCurto } from '../linhasDoConsultor.ts';
import { rotuloDaCategoria } from '../rotulosDaDespesa.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

const VALIDADE_DA_URL_EM_SEGUNDOS = 3600;
const BUCKET_DOS_ANEXOS = 'anexos';
const BUCKET_DAS_FOTOS_DO_CAMPO = 'campo-fotos';
const BUCKET_DOS_DOCUMENTOS = 'despesa-documentos';

type ClienteDaFazenda = { readonly id: string; readonly nome: string };

export function nomeDaCompetencia(competencia: string): string {
  const formato = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return formato.format(Date.parse(`${competencia.slice(0, 7)}-01T12:00:00Z`));
}

async function urlAssinada(cliente: ClienteSupabase, bucket: string, caminho: string): Promise<string | null> {
  const resposta = await cliente.storage.from(bucket).createSignedUrl(caminho, VALIDADE_DA_URL_EM_SEGUNDOS);
  return resposta.error === null ? resposta.data.signedUrl : null;
}

async function urlDaFoto(cliente: ClienteSupabase, caminho: string): Promise<string | null> {
  const doAnexo = await urlAssinada(cliente, BUCKET_DOS_ANEXOS, caminho);
  return doAnexo ?? urlAssinada(cliente, BUCKET_DAS_FOTOS_DO_CAMPO, caminho);
}

async function clienteDaFazenda(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<ClienteDaFazenda, ErroDeExemplo>> {
  const fazenda = await cliente.from('fazenda').select('cliente_id').eq('id', fazendaId).maybeSingle();
  if (fazenda.error !== null) return falha(falhaDaConsulta(fazenda.status));
  const clienteId = fazenda.data?.cliente_id ?? null;
  if (clienteId === null) return falha({ codigo: 'registro_nao_encontrado' });
  const nome = await cliente.from('cliente').select('nome').eq('id', clienteId).maybeSingle();
  if (nome.error !== null) return falha(falhaDaConsulta(nome.status));
  return sucesso({ id: clienteId, nome: nome.data?.nome ?? 'cliente da fazenda' });
}

async function itensComFoto(
  cliente: ClienteSupabase,
  itens: ReadonlyArray<{ data: string; visita: string; categoria: string; valor: number; fotoCaminho: string | null }>,
): Promise<ReadonlyArray<ItemDoExtratoDeDespesas>> {
  return Promise.all(
    itens.map(async (item, indice) => ({
      id: `${item.data}-${String(indice)}`,
      data: diaCurto(item.data),
      visita: item.visita,
      tipo: rotuloDaCategoria(item.categoria),
      valor: item.valor,
      fotoUrl: item.fotoCaminho === null ? null : await urlDaFoto(cliente, item.fotoCaminho),
    })),
  );
}

async function urlDoDocumento(
  cliente: ClienteSupabase,
  documento: { readonly documentoId: string; readonly caminho: string; readonly urlAssinada: string } | null,
): Promise<string | null> {
  if (documento === null) return null;
  return documento.urlAssinada === ''
    ? urlAssinada(cliente, BUCKET_DOS_DOCUMENTOS, documento.caminho)
    : documento.urlAssinada;
}

export async function lerExtratoDaFazenda(
  cliente: ClienteSupabase,
  fazendaId: string,
  competencia: string,
): Promise<Resultado<ExtratoDeDespesas, ErroDeExemplo>> {
  const permitido = await cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId });
  if (permitido.error !== null) return falha(falhaDaConsulta(permitido.status));
  if (!permitido.data) return falha({ codigo: 'sem_permissao' });
  const dono = await clienteDaFazenda(cliente, fazendaId);
  if (!dono.ok) return dono;
  const extrato = await chamarFuncao(cliente, 'extrato-de-despesas', { clienteId: dono.valor.id, competencia });
  if (!extrato.ok) return falha(extrato.erro);
  const lido = esquemaDoExtratoDeDespesas.safeParse(extrato.valor);
  if (!lido.success) return falha({ codigo: 'falha_no_servidor' });
  const itens = await itensComFoto(cliente, lido.data.itens);
  return sucesso({
    cliente: dono.valor.nome,
    competencia: nomeDaCompetencia(competencia),
    competenciaIso: `${competencia.slice(0, 7)}-01`,
    itens,
    total: itens.reduce((soma, item) => soma + item.valor, 0),
    documentoUrl: await urlDoDocumento(cliente, lido.data.documento),
  });
}
