import {
  esquemaDaSituacaoDoChamado,
  esquemaDoChamadoRespondido,
  esquemaDosDadosTecnicosDoChamado,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  CapturaDoChamado,
  ChamadoDoSuporte,
  FalhaDaLeituraDoSuporte,
  PortasDoSuporte,
} from '../../funcionalidades/suporte/portas.ts';
import { falhaDoCodigoDaGestao } from './canalDaGestaoSupabase.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { chamarFuncao } from './nucleo/chamarFuncao.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const BUCKET_DOS_ANEXOS = 'anexos';
const VALIDADE_DA_URL_EM_SEGUNDOS = 600;
const COLUNAS_DO_CHAMADO =
  'id, autor_nome, rota, descricao, dados_tecnicos, situacao, resposta, respondido_por, respondido_em, criado_em';

type Leitura<T> = Promise<Resultado<T, FalhaDaLeituraDoSuporte>>;

type LinhaDoChamado = {
  readonly id: string;
  readonly autor_nome: string;
  readonly rota: string;
  readonly descricao: string;
  readonly dados_tecnicos: unknown;
  readonly situacao: string;
  readonly resposta: string | null;
  readonly respondido_por: string | null;
  readonly respondido_em: string | null;
  readonly criado_em: string;
};

function respostaDa(linha: LinhaDoChamado, nomes: ReadonlyMap<string, string>): ChamadoDoSuporte['resposta'] {
  if (linha.resposta === null || linha.respondido_em === null) return null;
  return {
    texto: linha.resposta,
    respondidoPor: linha.respondido_por === null ? null : (nomes.get(linha.respondido_por) ?? null),
    respondidoEm: linha.respondido_em,
  };
}

function chamadoDa(linha: LinhaDoChamado, nomes: ReadonlyMap<string, string>): ChamadoDoSuporte | null {
  const situacao = esquemaDaSituacaoDoChamado.safeParse(linha.situacao);
  if (!situacao.success) return null;
  const tecnicos = esquemaDosDadosTecnicosDoChamado.safeParse(linha.dados_tecnicos);
  return {
    id: linha.id,
    autorNome: linha.autor_nome,
    rota: linha.rota,
    descricao: linha.descricao,
    criadoEm: linha.criado_em,
    situacao: situacao.data,
    dadosTecnicos: tecnicos.success ? tecnicos.data : null,
    resposta: respostaDa(linha, nomes),
  };
}

async function nomesDeQuemRespondeu(
  cliente: ClienteSupabase,
  linhas: ReadonlyArray<LinhaDoChamado>,
): Promise<ReadonlyMap<string, string>> {
  const ids = [...new Set(linhas.flatMap(({ respondido_por }) => (respondido_por === null ? [] : [respondido_por])))];
  if (ids.length === 0) return new Map();
  const lidos = await cliente.from('usuario').select('id, nome').in('id', ids);
  return new Map((lidos.data ?? []).map(({ id, nome }) => [id, nome]));
}

async function lerChamados(cliente: ClienteSupabase): Leitura<ReadonlyArray<ChamadoDoSuporte>> {
  const lida = await cliente.from('chamado').select(COLUNAS_DO_CHAMADO).order('criado_em', { ascending: true });
  if (lida.error !== null) return falha(falhaDaConsulta(lida.status));
  const nomes = await nomesDeQuemRespondeu(cliente, lida.data);
  const chamados = lida.data.map((linha) => chamadoDa(linha, nomes));
  if (chamados.some((chamado) => chamado === null)) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(chamados.filter((chamado): chamado is ChamadoDoSuporte => chamado !== null));
}

async function lerCaptura(cliente: ClienteSupabase, chamadoId: string): Leitura<CapturaDoChamado> {
  const lido = await cliente
    .from('anexo')
    .select('caminho')
    .eq('dono_tipo', 'chamado')
    .eq('dono_id', chamadoId)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lido.error !== null) return falha(falhaDaConsulta(lido.status));
  if (lido.data === null) return sucesso({ tipo: 'sem_captura' });
  const assinada = await cliente.storage
    .from(BUCKET_DOS_ANEXOS)
    .createSignedUrl(lido.data.caminho, VALIDADE_DA_URL_EM_SEGUNDOS);
  if (assinada.error !== null) return falha({ codigo: 'falha_no_servidor' });
  return sucesso({ tipo: 'imagem', url: assinada.data.signedUrl });
}

async function responderChamado(
  cliente: ClienteSupabase,
  pedido: Parameters<PortasDoSuporte['responderChamado']>[0],
): ReturnType<PortasDoSuporte['responderChamado']> {
  const chamada = await chamarFuncao(cliente, 'responder-chamado', {
    chave: pedido.chave,
    chamadoId: pedido.chamadoId,
    resposta: pedido.resposta,
  });
  if (!chamada.ok) {
    const { codigo } = chamada.erro;
    return falha(codigo === 'sem_conexao' ? { codigo } : falhaDoCodigoDaGestao(codigo));
  }
  return esquemaDoChamadoRespondido.safeParse(chamada.valor).success
    ? sucesso(null)
    : falha({ codigo: 'falha_no_servidor' });
}

export function criarSuporteSupabase(cliente: ClienteSupabase): PortasDoSuporte {
  return {
    lerChamados: () => lerChamados(cliente),
    lerCaptura: (chamadoId) => lerCaptura(cliente, chamadoId),
    responderChamado: (pedido) => responderChamado(cliente, pedido),
  };
}
