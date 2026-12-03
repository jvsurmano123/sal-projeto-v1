import type {
  FalhaDaGravacaoDaGestao,
  GravacaoDaGestao,
  Leitura,
  RepositorioDaGestao,
  Relogio,
} from '@central/aplicacao';
import { esquemaDaLinhaDaSatisfacao, linhaDoRegistro, type Json } from '@central/contratos';
import {
  falha,
  sucesso,
  type CarteiraDoCliente,
  type RespostaDeSatisfacao,
  type Resultado,
  type TrocaTemporariaDoCliente,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

type ErroDoBanco = { readonly code: string; readonly message: string } | null;

const FALHA_PELO_CODIGO: Readonly<Partial<Record<string, FalhaDaGravacaoDaGestao>>> = {
  '40001': { codigo: 'registro_desatualizado' },
  '23503': { codigo: 'registro_recusado' },
  '23514': { codigo: 'registro_recusado' },
  P0002: { codigo: 'registro_recusado' },
};
const UNICIDADE = '23505';
const UMA_POR_TRIMESTRE = 'resposta_de_satisfacao_uma_por_trimestre_uq';
const TAMANHO_DO_DIA = 10;

function ehJson(valor: unknown): valor is Json {
  return valor !== undefined;
}

function paraJson(valor: object): Json {
  const json: unknown = JSON.parse(JSON.stringify(valor));
  return ehJson(json) ? json : null;
}

function argumentos<T extends object>(gravacao: GravacaoDaGestao<T>) {
  return {
    p_chave: gravacao.chave,
    p_autor_id: gravacao.autorId,
    p_versao_esperada: gravacao.versaoEsperada,
    p_conteudo: paraJson(gravacao.comando),
    p_linha: paraJson(linhaDoRegistro(gravacao.registro)),
  };
}

export function resultadoDaGravacaoRegional(resposta: {
  readonly error: ErroDoBanco;
  readonly status: number;
}): Resultado<null, FalhaDaGravacaoDaGestao> {
  if (resposta.error === null) return sucesso(null);
  const { code, message } = resposta.error;
  if (code === UNICIDADE) {
    return falha(
      message.includes(UMA_POR_TRIMESTRE) ? { codigo: 'registro_recusado' } : { codigo: 'chave_reutilizada' },
    );
  }
  return falha(FALHA_PELO_CODIGO[code] ?? falhaDoSupabase(resposta.status));
}

function criarConsultaDaChave(cliente: ClienteDoServidor): RepositorioDaGestao<never>['jaGravou'] {
  return async (chave) => {
    const { data, error, status } = await cliente.from('comando_da_gestao').select('id').eq('id', chave).maybeSingle();
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(data === null ? 'nova' : 'ja_gravou');
  };
}

export function criarRepositorioDaSatisfacaoSupabase(
  cliente: ClienteDoServidor,
): RepositorioDaGestao<RespostaDeSatisfacao> {
  return {
    ler: async (id) => {
      const { data, error, status } = await cliente.from('resposta_de_satisfacao').select().eq('id', id).maybeSingle();
      if (error !== null) return falha(falhaDoSupabase(status));
      return sucesso(data === null ? null : esquemaDaLinhaDaSatisfacao.parse(data));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacaoRegional(await cliente.rpc('guardar_resposta_de_satisfacao', argumentos(gravacao))),
  };
}

type Atribuicao = {
  readonly consultor_id: string;
  readonly tipo: string;
  readonly inicio: string;
  readonly fim: string | null;
  readonly temporaria: boolean;
};

export function carteiraDasLinhas(
  id: string,
  linhas: {
    readonly fazendas: ReadonlyArray<{ readonly id: string }>;
    readonly atribuicoes: ReadonlyArray<Atribuicao>;
    readonly comandos: number;
  },
  hoje: string,
): CarteiraDoCliente {
  const vigentes = linhas.atribuicoes.filter(({ inicio, fim }) => inicio <= hoje && (fim === null || fim > hoje));
  const fixa = (tipo: string) => vigentes.find((linha) => linha.tipo === tipo && !linha.temporaria)?.consultor_id;
  const temporaria = linhas.atribuicoes.find(({ temporaria, fim }) => temporaria && fim !== null && fim > hoje);
  const troca: TrocaTemporariaDoCliente | null =
    temporaria === undefined || temporaria.fim === null
      ? null
      : { consultorId: temporaria.consultor_id, inicio: temporaria.inicio, fim: temporaria.fim };
  return {
    id,
    versao: linhas.comandos + 1,
    fazendaIds: linhas.fazendas.map((fazenda) => fazenda.id),
    responsavelId: fixa('responsavel') ?? null,
    secundarioId: fixa('secundario') ?? null,
    trocaTemporaria: troca,
  };
}

async function lerCarteira(
  cliente: ClienteDoServidor,
  relogio: Relogio,
  id: string,
): Leitura<CarteiraDoCliente | null> {
  const [existe, fazendas, atribuicoes, comandos] = await Promise.all([
    cliente.from('cliente').select('id').eq('id', id).maybeSingle(),
    cliente.from('fazenda').select('id').eq('cliente_id', id),
    cliente.from('atribuicao_cliente').select('consultor_id, tipo, inicio, fim, temporaria').eq('cliente_id', id),
    cliente
      .from('comando_da_gestao')
      .select('id', { count: 'exact', head: true })
      .eq('tabela', 'atribuicao_cliente')
      .eq('registro_id', id),
  ]);
  const falhou = [existe, fazendas, atribuicoes, comandos].find(({ error }) => error !== null);
  if (falhou !== undefined) return falha(falhaDoSupabase(falhou.status));
  if (existe.data === null) return sucesso(null);
  const hoje = new Date(relogio.agora()).toISOString().slice(0, TAMANHO_DO_DIA);
  const linhas = { fazendas: fazendas.data ?? [], atribuicoes: atribuicoes.data ?? [], comandos: comandos.count ?? 0 };
  return sucesso(carteiraDasLinhas(id, linhas, hoje));
}

export function criarRepositorioDaCarteiraSupabase(
  cliente: ClienteDoServidor,
  relogio: Relogio,
): RepositorioDaGestao<CarteiraDoCliente> {
  return {
    ler: (id) => lerCarteira(cliente, relogio, id),
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacaoRegional(await cliente.rpc('guardar_carteira_do_cliente', argumentos(gravacao))),
  };
}
