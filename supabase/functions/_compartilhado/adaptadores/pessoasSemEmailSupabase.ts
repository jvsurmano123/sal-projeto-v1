import type {
  AvisoDeCincoErros,
  ContasDaPessoaSemEmail,
  DecisaoDoPrimeiroAcesso,
  DecisorDoPrimeiroAcesso,
  FalhaDaPessoaSemEmail,
  FalhaDeConexao,
  NotificadorDoDono,
  PedidoDeGravacaoDaPessoaSemEmail,
  PessoaSemEmail,
  RepositorioDePessoasSemEmail,
} from '@central/aplicacao';
import { falha, sucesso, type Falha } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { criarContasDeAcessoSupabase } from './convitesSupabase.ts';

type ErroDoBanco = { readonly code: string };

function falhaDoBanco(
  erro: ErroDoBanco,
  duplicado: 'usuario_em_uso' | 'dado_invalido' = 'dado_invalido',
): FalhaDaPessoaSemEmail {
  if (erro.code === '') return { codigo: 'sem_conexao' };
  if (erro.code === '23505') return { codigo: duplicado };
  if (['22023', '23503', '23514', '22P02'].includes(erro.code)) return { codigo: 'dado_invalido' };
  return { codigo: 'falha_no_servidor' };
}

function falhaDeConexao(erro: ErroDoBanco): Falha<FalhaDeConexao> {
  return falha({ codigo: erro.code === '' ? 'sem_conexao' : 'falha_no_servidor' });
}

const PERFIS_DA_FAZENDA: ReadonlyArray<PessoaSemEmail['perfil']> = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];

function perfilDaFazenda(valor: string): PessoaSemEmail['perfil'] | null {
  return PERFIS_DA_FAZENDA.find((perfil) => perfil === valor) ?? null;
}

function criarPessoaNoBanco(cliente: ClienteDoServidor) {
  return async (pedido: PedidoDeGravacaoDaPessoaSemEmail) => {
    try {
      const { error } = await cliente.rpc('criar_pessoa_sem_email', {
        p_usuario_id: pedido.pessoa.usuarioId,
        p_fazenda_id: pedido.pessoa.fazendaId,
        p_usuario_autor_id: pedido.autorId,
        p_nome: pedido.pessoa.nome,
        p_nome_de_usuario: pedido.pessoa.nomeDeUsuario,
        p_email: pedido.pessoa.emailInterno,
        p_perfil: pedido.pessoa.perfil,
        p_retiros: [...pedido.pessoa.retiros],
        p_codigo_hash: pedido.codigoHash,
        p_expira_em: pedido.expiraEm,
      });
      return error === null ? sucesso(null) : falha(falhaDoBanco(error, 'usuario_em_uso'));
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

function trocarCodigoNoBanco(cliente: ClienteDoServidor) {
  return async (usuarioId: string, codigoHash: string, expiraEm: string) => {
    try {
      const { error } = await cliente.rpc('trocar_codigo_provisorio', {
        p_usuario_id: usuarioId,
        p_codigo_hash: codigoHash,
        p_expira_em: expiraEm,
      });
      return error === null ? sucesso(null) : falha(falhaDoBanco(error));
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

function consumirCodigoNoBanco(cliente: ClienteDoServidor) {
  return async (usuarioId: string) => {
    try {
      const { error } = await cliente.rpc('consumir_codigo_provisorio', { p_usuario_id: usuarioId });
      return error === null ? sucesso(null) : falha(falhaDoBanco(error));
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

async function lerUsuario(cliente: ClienteDoServidor, usuarioId: string) {
  const { data, error } = await cliente
    .from('usuario')
    .select('id, nome, nome_de_usuario, email')
    .eq('id', usuarioId)
    .maybeSingle();
  if (error !== null) return falhaDeConexao(error);
  return sucesso(data);
}

async function lerVinculo(cliente: ClienteDoServidor, fazendaId: string, usuarioId: string) {
  const { data, error } = await cliente
    .from('usuario_fazenda')
    .select('fazenda_id, perfil, retiros')
    .eq('usuario_id', usuarioId)
    .eq('fazenda_id', fazendaId)
    .maybeSingle();
  if (error !== null) return falhaDeConexao(error);
  if (data === null) return sucesso(null);
  const perfil = perfilDaFazenda(data.perfil);
  if (perfil === null) return falha({ codigo: 'falha_no_servidor' as const });
  return sucesso({ fazenda_id: data.fazenda_id, perfil, retiros: data.retiros });
}

function pessoaDaLeitura(
  usuario: {
    readonly id: string;
    readonly nome: string;
    readonly nome_de_usuario: string | null;
    readonly email: string | null;
  },
  vinculo: { readonly fazenda_id: string; readonly perfil: PessoaSemEmail['perfil']; readonly retiros: string[] },
): PessoaSemEmail {
  return {
    usuarioId: usuario.id,
    fazendaId: vinculo.fazenda_id,
    nome: usuario.nome,
    nomeDeUsuario: usuario.nome_de_usuario ?? '',
    emailInterno: usuario.email ?? '',
    perfil: vinculo.perfil,
    retiros: vinculo.retiros,
  };
}

function lerPessoaNoBanco(cliente: ClienteDoServidor) {
  return async (fazendaId: string, usuarioId: string) => {
    try {
      const usuario = await lerUsuario(cliente, usuarioId);
      if (!usuario.ok) return usuario;
      if (usuario.valor === null || usuario.valor.nome_de_usuario === null) return sucesso(null);
      const vinculo = await lerVinculo(cliente, fazendaId, usuarioId);
      if (!vinculo.ok) return vinculo;
      if (vinculo.valor === null) return sucesso(null);
      return sucesso(pessoaDaLeitura(usuario.valor, vinculo.valor));
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

function textoDoJson(valor: object, chave: string): string | null {
  const campo: unknown = Reflect.get(valor, chave);
  return typeof campo === 'string' ? campo : null;
}

function situacaoDoJson(valor: object): string | null {
  return textoDoJson(valor, 'situacao');
}

function okDoJson(valor: object): DecisaoDoPrimeiroAcesso | null {
  const usuarioId = textoDoJson(valor, 'usuario_id');
  return usuarioId === null ? null : { situacao: 'ok', usuarioId };
}

function recusadoDoJson(valor: object): DecisaoDoPrimeiroAcesso | null {
  const usuarioId = textoDoJson(valor, 'usuario_id');
  const fazendaId = textoDoJson(valor, 'fazenda_id');
  const ocorrencia = textoDoJson(valor, 'ocorrencia');
  const avisar: unknown = Reflect.get(valor, 'avisar');
  const dono: unknown = Reflect.get(valor, 'dono_id');
  if (usuarioId === null || fazendaId === null || ocorrencia === null || typeof avisar !== 'boolean') return null;
  if (dono !== null && typeof dono !== 'string') return null;
  return { situacao: 'recusado', usuarioId, donoId: dono, fazendaId, ocorrencia, avisar };
}

function decisaoDoJson(valor: unknown): DecisaoDoPrimeiroAcesso | null {
  if (valor === null || typeof valor !== 'object') return null;
  const situacao = situacaoDoJson(valor);
  if (situacao === 'aguarde' || situacao === 'vencido' || situacao === 'desconhecido') return { situacao };
  if (situacao === 'ok') return okDoJson(valor);
  return situacao === 'recusado' ? recusadoDoJson(valor) : null;
}

function decidirNoBanco(cliente: ClienteDoServidor) {
  return async (pedido: {
    readonly nomeDeUsuario: string;
    readonly codigoHash: string;
    readonly redeHash: string;
    readonly agora: string;
    readonly esperasEmMinutos: ReadonlyArray<number>;
  }) => {
    try {
      const { data, error } = await cliente.rpc('decidir_primeiro_acesso', {
        p_nome_de_usuario: pedido.nomeDeUsuario,
        p_codigo_hash: pedido.codigoHash,
        p_rede_hash: pedido.redeHash,
        p_agora: pedido.agora,
        p_esperas_em_minutos: [...pedido.esperasEmMinutos],
      });
      if (error !== null) return falhaDeConexao(error);
      const decisao = decisaoDoJson(data);
      return decisao === null ? falha({ codigo: 'falha_no_servidor' as const }) : sucesso(decisao);
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

function avisarCincoErrosNoBanco(cliente: ClienteDoServidor) {
  return async (aviso: AvisoDeCincoErros) => {
    if (aviso.donoId === null) return falha({ codigo: 'falha_no_servidor' as const });
    try {
      const { error } = await cliente.rpc('avisar_dono_do_codigo', {
        p_dono_id: aviso.donoId,
        p_fazenda_id: aviso.fazendaId,
        p_usuario_id: aviso.usuarioId,
        p_ocorrencia: aviso.ocorrencia,
        p_nome: aviso.nome,
      });
      return error === null ? sucesso(null) : falhaDeConexao(error);
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}

export function criarRepositorioDePessoasSemEmailSupabase(
  cliente: ClienteDoServidor,
): RepositorioDePessoasSemEmail & DecisorDoPrimeiroAcesso & NotificadorDoDono {
  return {
    criar: criarPessoaNoBanco(cliente),
    trocarCodigo: trocarCodigoNoBanco(cliente),
    consumirCodigo: consumirCodigoNoBanco(cliente),
    lerPessoa: lerPessoaNoBanco(cliente),
    decidir: decidirNoBanco(cliente),
    avisarCincoErros: avisarCincoErrosNoBanco(cliente),
  };
}

export function criarContasDaPessoaSemEmailSupabase(
  cliente: ClienteDoServidor,
  criarClienteDeLogin: Parameters<typeof criarContasDeAcessoSupabase>[1],
): ReturnType<typeof criarContasDeAcessoSupabase> & ContasDaPessoaSemEmail {
  return {
    ...criarContasDeAcessoSupabase(cliente, criarClienteDeLogin),
    atualizarSenha: async (usuarioId, senha) => {
      try {
        const { error } = await cliente.auth.admin.updateUserById(usuarioId, { password: senha });
        if (error === null) return sucesso(null);
        return falha(
          error.code === 'weak_password'
            ? { codigo: 'senha_fraca' as const }
            : { codigo: 'falha_no_servidor' as const },
        );
      } catch {
        return falha({ codigo: 'sem_conexao' as const });
      }
    },
  };
}
