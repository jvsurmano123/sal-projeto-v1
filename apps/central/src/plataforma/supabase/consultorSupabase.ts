import type { EnvioDaGestao, FalhaDoPedidoDeGestao, Relogio } from '@central/aplicacao';
import { esquemaDaGeracaoDoDocumentoDeDespesas, esquemaDoAnexoGuardado } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  AnexoGuardado,
  ComandosDoConsultor,
  ConsultorReal,
  DocumentoDeReembolso,
} from '../../funcionalidades/consultor/portas.ts';
import { novoUuidV7 } from '../ids.ts';
import { enviarParaFuncao, falhaDaChamada, falhaDoCodigoDaGestao } from './canalDaGestaoSupabase.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './nucleo/chamarFuncao.ts';
import { criarLeitoresDoConsultorSupabase } from './leitoresDoConsultorSupabase.ts';
import { diaDeHoje } from './leitorDaRegiaoSupabase.ts';
import { lerPrevisaoDeNucleoSupabase } from './previsaoDeNucleoSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';
import { concluirArtigoSupabase, lerTrilhaSupabase } from './trilhaDoConsultorSupabase.ts';

const BUCKET_DOS_DOCUMENTOS = 'despesa-documentos';
const VALIDADE_DA_URL_EM_SEGUNDOS = 3600;

type Resposta<T> = Resultado<T, FalhaDoPedidoDeGestao>;

function registrarFalha(falhaDoComando: FalhaDoComando): Resposta<never> {
  return falha(falhaDoCodigoDaGestao(falhaDoComando.codigo));
}

async function urlAssinada(cliente: ClienteSupabase, bucket: string, caminho: string): Promise<string | null> {
  const resposta = await cliente.storage.from(bucket).createSignedUrl(caminho, VALIDADE_DA_URL_EM_SEGUNDOS);
  return resposta.error === null ? resposta.data.signedUrl : null;
}

async function enviarPasto(cliente: ClienteSupabase, pedido: Parameters<ComandosDoConsultor['enviarPasto']>[0]) {
  const { fazendaId, retiroId, nome, areaHa } = pedido.comando;
  const corpo = {
    modo: 'cadastrar',
    pastoId: pedido.id,
    fazendaId,
    retiroId,
    nome,
    areaFormada: areaHa,
    areaCalculadaHa: null,
    valeACalculada: false,
  };
  const chamada = await cliente.functions.invoke<unknown>('guardar-pasto', { body: corpo });
  return chamada.error === null ? sucesso(null) : falha(await falhaDaChamada(chamada.error));
}

async function marcarComoLidos(cliente: ClienteSupabase, ids: ReadonlyArray<string>): EnvioDaGestao {
  const resposta = await cliente.rpc('marcar_avisos_como_lidos', { p_ids: [...ids] });
  return resposta.error === null ? sucesso(null) : falha(falhaDaConsulta(resposta.status));
}

async function guardarAnexo(
  cliente: ClienteSupabase,
  anexo: Parameters<ComandosDoConsultor['enviarAnexoDaDespesa']>[0],
): Promise<Resposta<AnexoGuardado>> {
  const chamada = await chamarFuncao(cliente, 'guardar-anexo', {
    id: novoUuidV7(),
    donoTipo: 'despesa',
    donoId: anexo.despesaId,
    jpegBase64: anexo.jpegBase64,
  });
  if (!chamada.ok) return registrarFalha(chamada.erro);
  const lida = esquemaDoAnexoGuardado.safeParse(chamada.valor);
  if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ caminho: lida.data.caminho, repeticao: lida.data.repeticao });
}

async function enviarMes(
  cliente: ClienteSupabase,
  pedido: Parameters<ComandosDoConsultor['enviarMesDasDespesas']>[0],
): EnvioDaGestao {
  const chamada = await chamarFuncao(cliente, 'enviar-despesas', { chave: pedido.chave, mes: pedido.mes });
  return chamada.ok ? sucesso(null) : falha(falhaDoCodigoDaGestao(chamada.erro.codigo));
}

async function gerarRelatorio(cliente: ClienteSupabase, competencia: string): Promise<Resposta<DocumentoDeReembolso>> {
  const chamada = await chamarFuncao(cliente, 'gerar-documento-de-despesas', { tipo: 'reembolso', competencia });
  if (!chamada.ok) return registrarFalha(chamada.erro);
  const lida = esquemaDaGeracaoDoDocumentoDeDespesas.safeParse(chamada.valor);
  if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
  if (lida.data.documentoId === null) return falha({ codigo: 'recusado', motivo: 'sem_despesas_no_mes' });
  const url = await urlAssinada(cliente, BUCKET_DOS_DOCUMENTOS, lida.data.caminho);
  return url === null ? falha({ codigo: 'recusado', motivo: 'documento_sem_acesso' }) : sucesso({ url, competencia });
}

export function criarComandosDoConsultorSupabase(cliente: ClienteSupabase): ComandosDoConsultor {
  return {
    enviarDespesa: (pedido) => enviarParaFuncao(cliente, 'registrar-despesa', pedido),
    enviarClienteNovo: (pedido) => enviarParaFuncao(cliente, 'cadastrar-cliente', pedido),
    enviarImplantacao: (pedido) => enviarParaFuncao(cliente, 'implantar-fazenda', pedido),
    enviarPasto: (pedido) => enviarPasto(cliente, pedido),
    marcarAvisosComoLidos: (ids) => marcarComoLidos(cliente, ids),
    concluirArtigoDaTrilha: (artigo) => concluirArtigoSupabase(cliente, artigo),
    enviarAnexoDaDespesa: (anexo) => guardarAnexo(cliente, anexo),
    enviarMesDasDespesas: (pedido) => enviarMes(cliente, pedido),
    gerarRelatorioDeReembolso: ({ competencia }) => gerarRelatorio(cliente, competencia),
  };
}

export function criarConsultorSupabase(cliente: ClienteSupabase, relogio: Relogio): ConsultorReal {
  return {
    leitores: {
      ...criarLeitoresDoConsultorSupabase(cliente, relogio),
      lerTrilha: () => lerTrilhaSupabase(cliente, diaDeHoje(relogio)),
      lerPrevisaoDeNucleo: () => lerPrevisaoDeNucleoSupabase(cliente, diaDeHoje(relogio)),
    },
    comandos: criarComandosDoConsultorSupabase(cliente),
  };
}
