import type { FalhaDaGravacaoDaGestao, GravacaoDaGestao, Leitura, RepositorioDaGestao } from '@central/aplicacao';
import {
  esquemaDaLinhaDaAcao,
  esquemaDaLinhaDaEquipe,
  esquemaDaLinhaDaVisita,
  esquemaDaLinhaDoAlerta,
  esquemaDaLinhaDoComentario,
  esquemaDaLinhaDoContrato,
  esquemaDaLinhaDoPedido,
  linhaDoRegistro,
  roteiroParaGravar,
  type Json,
} from '@central/contratos';
import {
  falha,
  sucesso,
  type AcaoDoPlano,
  type AlertaDaFazenda,
  type ComentarioDaAcao,
  type Contrato,
  type PedidoDeAprovacao,
  type PessoaDaFazenda,
  type Resultado,
  type Visita,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

type RespostaDoBanco = { readonly error: { readonly code: string } | null; readonly status: number };
type LinhaLida<L> = RespostaDoBanco & { readonly data: L | null };

const FALHA_PELO_CODIGO: Readonly<Partial<Record<string, FalhaDaGravacaoDaGestao>>> = {
  '23505': { codigo: 'chave_reutilizada' },
  '40001': { codigo: 'registro_desatualizado' },
  '23503': { codigo: 'registro_recusado' },
  '23514': { codigo: 'registro_recusado' },
  LG005: { codigo: 'registro_recusado' },
};
const UNICIDADE = '23505';
const SO_PELA_UNICIDADE_DO_CONTRATO = 'contrato_um_vigente_por_cliente_uq';

function ehJson(valor: unknown): valor is Json {
  return valor !== undefined;
}

function paraJson(valor: object): Json {
  const json: unknown = JSON.parse(JSON.stringify(valor));
  return ehJson(json) ? json : null;
}

export function argumentosComALinha(gravacao: Omit<GravacaoDaGestao<unknown>, 'registro'>, linha: object) {
  return {
    p_chave: gravacao.chave,
    p_autor_id: gravacao.autorId,
    p_versao_esperada: gravacao.versaoEsperada,
    p_conteudo: paraJson(gravacao.comando),
    p_linha: paraJson(linha),
  };
}

export function argumentos<T extends object>(gravacao: GravacaoDaGestao<T>) {
  return argumentosComALinha(gravacao, linhaDoRegistro(gravacao.registro));
}

export function resultadoDaGravacao(
  resposta: RespostaDoBanco & { readonly error: { readonly code: string; readonly message: string } | null },
): Resultado<null, FalhaDaGravacaoDaGestao> {
  if (resposta.error === null) return sucesso(null);
  const { code, message } = resposta.error;
  if (code === UNICIDADE && message.includes(SO_PELA_UNICIDADE_DO_CONTRATO))
    return falha({ codigo: 'registro_recusado' });
  return falha(FALHA_PELO_CODIGO[code] ?? falhaDoSupabase(resposta.status));
}

export function converter<L, T>(lida: LinhaLida<L>, ler: (linha: L) => T): Leitura<T | null> {
  if (lida.error !== null) return Promise.resolve(falha(falhaDoSupabase(lida.status)));
  return Promise.resolve(sucesso(lida.data === null ? null : ler(lida.data)));
}

export function criarConsultaDaChave(cliente: ClienteDoServidor): RepositorioDaGestao<never>['jaGravou'] {
  return async (chave) => {
    const { data, error, status } = await cliente.from('comando_da_gestao').select('id').eq('id', chave).maybeSingle();
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(data === null ? 'nova' : 'ja_gravou');
  };
}

export function criarRepositorioDasAcoesSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<AcaoDoPlano> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('acao_do_plano').select().eq('id', id).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDaAcao.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) => resultadoDaGravacao(await cliente.rpc('guardar_acao_do_plano', argumentos(gravacao))),
  };
}

export function criarRepositorioDosAlertasSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<AlertaDaFazenda> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('alerta_da_fazenda').select().eq('id', id).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDoAlerta.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(await cliente.rpc('guardar_alerta_da_fazenda', argumentos(gravacao))),
  };
}

export function criarRepositorioDasVisitasSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<Visita> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('visita').select().eq('id', id).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDaVisita.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) => {
      const registro = { ...gravacao.registro, roteiro: roteiroParaGravar(gravacao.registro.roteiro) };
      return resultadoDaGravacao(await cliente.rpc('guardar_visita', argumentos({ ...gravacao, registro })));
    },
  };
}

export function criarRepositorioDosPedidosSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<PedidoDeAprovacao> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('pedido_de_aprovacao').select().eq('id', id).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDoPedido.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(await cliente.rpc('guardar_pedido_de_aprovacao', argumentos(gravacao))),
  };
}

export function criarRepositorioDaEquipeSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<PessoaDaFazenda> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('usuario_fazenda').select().eq('id', id).maybeSingle();
      if (lida.error !== null || lida.data === null)
        return converter(lida, (linha) => esquemaDaLinhaDaEquipe.parse(linha));
      const pessoa = esquemaDaLinhaDaEquipe.parse(lida.data);
      const outros = await cliente
        .from('usuario_fazenda')
        .select('id', { count: 'exact', head: true })
        .eq('fazenda_id', pessoa.fazendaId)
        .eq('perfil', 'admin')
        .eq('ativo', true)
        .neq('id', id);
      if (outros.error !== null) return falha(falhaDoSupabase(outros.status));
      return sucesso({ ...pessoa, outrosAdminsAtivos: outros.count ?? 0 });
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(await cliente.rpc('guardar_usuario_fazenda', argumentos(gravacao))),
  };
}

export function criarRepositorioDosContratosSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<Contrato> {
  return {
    ler: async (id) => {
      const [contrato, valor] = await Promise.all([
        cliente.from('contrato').select().eq('id', id).maybeSingle(),
        cliente
          .from('contrato_valor')
          .select('mensalidade')
          .eq('contrato_id', id)
          .order('contrato_versao', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (valor.error !== null) return falha(falhaDoSupabase(valor.status));
      const mensalidade = valor.data?.mensalidade ?? null;
      return converter(contrato, (linha) => ({ ...esquemaDaLinhaDoContrato.parse(linha), mensalidade }));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) => resultadoDaGravacao(await cliente.rpc('guardar_contrato', argumentos(gravacao))),
  };
}

export function criarRepositorioDosComentariosSupabase(
  cliente: ClienteDoServidor,
): RepositorioDaGestao<ComentarioDaAcao> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('acao_comentario').select().eq('id', id).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDoComentario.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(await cliente.rpc('guardar_comentario_da_acao', argumentos(gravacao))),
  };
}
