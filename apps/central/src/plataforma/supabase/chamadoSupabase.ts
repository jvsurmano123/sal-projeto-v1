import { esquemaDeAbrirChamado, esquemaDoAnexoGuardado, esquemaDoChamadoAberto } from '@central/contratos';
import { falha, SITUACOES_DO_CHAMADO, sucesso, type Resultado, type SituacaoDoChamado } from '@central/dominio';
import type {
  CanalDoChamado,
  ChamadoDoUsuario,
  FalhaDoChamado,
  PedidoDaCaptura,
  PedidoDoChamado,
} from '../../funcionalidades/reportar-problema/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './nucleo/chamarFuncao.ts';
import { quemSou } from './leitoresDoConsultorSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const LIMITE_DE_CHAMADOS = 20;
const FUSO_DA_MAXIMA = 'America/Cuiaba';
const SEM_PERMISSAO = new Set(['nao_autenticado', 'sem_permissao', 'acao_fora_do_perfil', 'sem_sessao']);

type Envio = Promise<Resultado<null, FalhaDoChamado>>;

export type LinhaDoChamado = {
  readonly id: string;
  readonly situacao: string;
  readonly descricao: string;
  readonly rota: string;
  readonly criado_em: string;
  readonly resposta: string | null;
  readonly respondido_em: string | null;
};

export function falhaDoChamado(falhaDoComando: FalhaDoComando): FalhaDoChamado {
  const { codigo } = falhaDoComando;
  if (codigo === 'sem_conexao' || codigo === 'falha_no_servidor') return { codigo };
  if (SEM_PERMISSAO.has(codigo)) return { codigo: 'sem_permissao' };
  return { codigo: 'recusado', motivo: codigo };
}

async function abrir(cliente: ClienteSupabase, pedido: PedidoDoChamado): Envio {
  const corpo = esquemaDeAbrirChamado.safeParse(pedido);
  if (!corpo.success) return falha({ codigo: 'recusado', motivo: 'pedido_invalido' });
  const chamada = await chamarFuncao(cliente, 'abrir-chamado', corpo.data);
  if (!chamada.ok) return falha(falhaDoChamado(chamada.erro));
  return esquemaDoChamadoAberto.safeParse(chamada.valor).success
    ? sucesso(null)
    : falha({ codigo: 'falha_no_servidor' });
}

export function corpoDaCaptura(pedido: PedidoDaCaptura) {
  return { id: pedido.id, donoTipo: 'chamado', donoId: pedido.chamadoId, jpegBase64: pedido.jpegBase64 } as const;
}

async function guardarCaptura(cliente: ClienteSupabase, pedido: PedidoDaCaptura): Envio {
  const chamada = await chamarFuncao(cliente, 'guardar-anexo', corpoDaCaptura(pedido));
  if (!chamada.ok) return falha(falhaDoChamado(chamada.erro));
  return esquemaDoAnexoGuardado.safeParse(chamada.valor).success
    ? sucesso(null)
    : falha({ codigo: 'falha_no_servidor' });
}

function situacaoDoChamado(situacao: string): SituacaoDoChamado {
  return SITUACOES_DO_CHAMADO.find((conhecida) => conhecida === situacao) ?? 'aberto';
}

export function chamadosDaPessoa(linhas: ReadonlyArray<LinhaDoChamado>): ReadonlyArray<ChamadoDoUsuario> {
  const formato = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: FUSO_DA_MAXIMA,
  });
  return linhas.map((linha) => ({
    id: linha.id,
    situacao: situacaoDoChamado(linha.situacao),
    descricao: linha.descricao,
    rota: linha.rota,
    abertoEm: formato.format(Date.parse(linha.criado_em)),
    resposta: linha.resposta,
    respondidoEm: linha.respondido_em === null ? null : formato.format(Date.parse(linha.respondido_em)),
  }));
}

async function lerMeusChamados(
  cliente: ClienteSupabase,
): Promise<Resultado<ReadonlyArray<ChamadoDoUsuario>, FalhaDoChamado>> {
  const eu = await quemSou(cliente);
  if (!eu.ok) return falha({ codigo: 'sem_permissao' });
  const resposta = await cliente
    .from('chamado')
    .select('id, situacao, descricao, rota, criado_em, resposta, respondido_em')
    .eq('autor_id', eu.valor)
    .order('criado_em', { ascending: false })
    .limit(LIMITE_DE_CHAMADOS);
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  return sucesso(chamadosDaPessoa(resposta.data));
}

export function criarCanalDoChamadoSupabase(cliente: ClienteSupabase): CanalDoChamado {
  return {
    abrir: (pedido) => abrir(cliente, pedido),
    guardarCaptura: (pedido) => guardarCaptura(cliente, pedido),
    lerMeusChamados: () => lerMeusChamados(cliente),
  };
}
