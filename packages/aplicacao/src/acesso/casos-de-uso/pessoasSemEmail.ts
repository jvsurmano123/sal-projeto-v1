import {
  codigoProvisorioValido,
  conferirPerfilERetiros,
  emailInternoDoUsuario,
  ESPERAS_DO_PRIMEIRO_ACESSO_EM_MINUTOS,
  expiraEmDoCodigoProvisorio,
  falha,
  normalizarNomeDeUsuario,
  podeCriarPessoaSemEmail,
  podeGerarNovaSenhaProvisoria,
  sucesso,
  sugerirNomeDeUsuario,
  TAMANHO_MINIMO_DA_SENHA,
  validarNomeDeUsuario,
  type PerfilDaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type {
  AparelhoDoPrimeiroAcesso,
  DecisaoDoPrimeiroAcesso as Decisao,
  DependenciasDaPessoaSemEmail,
  DependenciasDoPrimeiroAcesso,
  ErroDaCriacaoDaPessoaSemEmail,
  PessoaSemEmail,
  ErroDoPrimeiroAcesso,
  SessoesDaPessoaSemEmail,
} from '../pessoasSemEmail.ts';

export type PedidoDeCriacaoDaPessoaSemEmail = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly nomeDeUsuario?: string | undefined;
  readonly perfil: PerfilDaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

export type PedidoDePrimeiroAcesso = {
  readonly usuario: string;
  readonly codigo: string;
  readonly novaSenha: string;
  readonly redeHash: string;
  readonly aparelho: AparelhoDoPrimeiroAcesso;
};

export type PedidoDeNovaSenhaProvisoria = {
  readonly fazendaId: string;
  readonly usuarioId: string;
};

type DependenciasComRelogio = DependenciasDaPessoaSemEmail & { readonly relogio: Relogio };

export type DependenciasDaNovaSenhaProvisoria = Pick<DependenciasDaPessoaSemEmail, 'pessoas' | 'cofre' | 'contas'> & {
  readonly contas: DependenciasDaPessoaSemEmail['contas'] &
    DependenciasDoPrimeiroAcesso['contas'] &
    SessoesDaPessoaSemEmail;
};

type PessoaConferida = {
  readonly nomeDeUsuario: string;
  readonly perfil: PerfilDaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

type ContextoDaCriacao = {
  readonly dependencias: DependenciasComRelogio;
  readonly autor: UsuarioParaAutorizar;
  readonly pedido: PedidoDeCriacaoDaPessoaSemEmail;
  readonly conferida: PessoaConferida;
};

const agoraEmTexto = (relogio: Relogio) => new Date(relogio.agora()).toISOString();
const ERRO_GENERICO_DO_PRIMEIRO_ACESSO = falha({ codigo: 'primeiro_acesso_recusado' as const });

function conferirPedido(
  autor: UsuarioParaAutorizar,
  pedido: PedidoDeCriacaoDaPessoaSemEmail,
): Resultado<PessoaConferida, ErroDaCriacaoDaPessoaSemEmail> {
  const permitido = podeCriarPessoaSemEmail(autor, pedido.fazendaId, pedido.perfil);
  if (!permitido.ok) return permitido;
  const nome = validarNomeDeUsuario(pedido.nomeDeUsuario ?? sugerirNomeDeUsuario(pedido.nome));
  if (!nome.ok) return nome;
  const perfil = conferirPerfilERetiros(pedido.perfil, pedido.retiros);
  if (!perfil.ok) return perfil;
  return sucesso({ nomeDeUsuario: nome.valor, perfil: pedido.perfil, retiros: perfil.valor });
}

async function prepararCredenciais(dependencias: DependenciasComRelogio, perfil: PerfilDaFazenda) {
  const senha = await dependencias.cofre.sortearSenha();
  const codigo = dependencias.cofre.sortearCodigo();
  const codigoHash = await dependencias.cofre.resumirCodigo(codigo);
  const expiraEm = expiraEmDoCodigoProvisorio(agoraEmTexto(dependencias.relogio), perfil);
  return { senha, codigo, codigoHash, expiraEm };
}

function pessoaDaConta(usuarioId: string, emailInterno: string, contexto: ContextoDaCriacao): PessoaSemEmail {
  const { pedido, conferida } = contexto;
  return {
    usuarioId,
    fazendaId: pedido.fazendaId,
    nome: pedido.nome.trim(),
    nomeDeUsuario: conferida.nomeDeUsuario,
    emailInterno,
    perfil: conferida.perfil,
    retiros: conferida.retiros,
  };
}

async function criarContaEGravar(
  contexto: ContextoDaCriacao,
): Promise<Resultado<{ readonly nomeDeUsuario: string; readonly codigo: string }, ErroDaCriacaoDaPessoaSemEmail>> {
  const { dependencias, autor, conferida } = contexto;
  const { senha, codigo, codigoHash, expiraEm } = await prepararCredenciais(dependencias, conferida.perfil);
  const emailInterno = emailInternoDoUsuario(conferida.nomeDeUsuario);
  const conta = await dependencias.contas.criarConta(emailInterno, senha);
  if (!conta.ok) return conta.erro.codigo === 'conta_existente' ? falha({ codigo: 'usuario_em_uso' }) : conta;
  const gravado = await dependencias.pessoas.criar({
    autorId: autor.id,
    pessoa: pessoaDaConta(conta.valor, emailInterno, contexto),
    codigoHash,
    expiraEm,
  });
  if (!gravado.ok) {
    await dependencias.contas.desfazerConta(conta.valor);
    return gravado;
  }
  return sucesso({ nomeDeUsuario: conferida.nomeDeUsuario, codigo });
}

export function criarPessoaSemEmail(dependencias: DependenciasComRelogio) {
  return (autor: UsuarioParaAutorizar, pedido: PedidoDeCriacaoDaPessoaSemEmail) => {
    const conferida = conferirPedido(autor, pedido);
    if (!conferida.ok) return Promise.resolve(conferida);
    return criarContaEGravar({ dependencias, autor, pedido, conferida: conferida.valor });
  };
}

async function decidirAcesso(
  dependencias: DependenciasDoPrimeiroAcesso & { readonly relogio: Relogio },
  pedido: PedidoDePrimeiroAcesso,
): Promise<Resultado<Decisao, ErroDoPrimeiroAcesso>> {
  return dependencias.decisor.decidir({
    nomeDeUsuario: normalizarNomeDeUsuario(pedido.usuario),
    codigoHash: await dependencias.cofre.resumirCodigo(pedido.codigo),
    redeHash: pedido.redeHash,
    agora: agoraEmTexto(dependencias.relogio),
    esperasEmMinutos: [...ESPERAS_DO_PRIMEIRO_ACESSO_EM_MINUTOS],
  });
}

async function tratarRecusa(
  dependencias: DependenciasDoPrimeiroAcesso,
  decisao: Exclude<Decisao, { readonly situacao: 'ok' }>,
  usuario: string,
): Promise<Resultado<{ readonly concluido: true }, ErroDoPrimeiroAcesso>> {
  if (decisao.situacao === 'recusado' && decisao.avisar) {
    const aviso = await dependencias.notificador.avisarCincoErros({
      usuarioId: decisao.usuarioId,
      donoId: decisao.donoId,
      fazendaId: decisao.fazendaId,
      ocorrencia: decisao.ocorrencia,
      nome: normalizarNomeDeUsuario(usuario),
    });
    if (!aviso.ok) return aviso;
  }
  return ERRO_GENERICO_DO_PRIMEIRO_ACESSO;
}

function pedidoDoPrimeiroAcessoValido(pedido: PedidoDePrimeiroAcesso): boolean {
  return codigoProvisorioValido(pedido.codigo) && pedido.novaSenha.length >= TAMANHO_MINIMO_DA_SENHA;
}

export function criarPrimeiroAcesso(dependencias: DependenciasDoPrimeiroAcesso & { readonly relogio: Relogio }) {
  return async (
    pedido: PedidoDePrimeiroAcesso,
  ): Promise<Resultado<{ readonly concluido: true }, ErroDoPrimeiroAcesso>> => {
    if (!pedidoDoPrimeiroAcessoValido(pedido)) return ERRO_GENERICO_DO_PRIMEIRO_ACESSO;
    const decisao = await decidirAcesso(dependencias, pedido);
    if (!decisao.ok) return decisao;
    if (decisao.valor.situacao !== 'ok') return tratarRecusa(dependencias, decisao.valor, pedido.usuario);
    const senha = await dependencias.contas.atualizarSenha(decisao.valor.usuarioId, pedido.novaSenha);
    if (!senha.ok) return senha;
    const consumido = await dependencias.pessoas.consumirCodigo(decisao.valor.usuarioId, pedido.aparelho);
    if (!consumido.ok) {
      return consumido.erro.codigo === 'sem_conexao'
        ? falha({ codigo: 'sem_conexao' })
        : falha({ codigo: 'falha_no_servidor' });
    }
    return sucesso({ concluido: true });
  };
}

async function conferirAlvoDaNovaSenha(
  pessoas: DependenciasDaNovaSenhaProvisoria['pessoas'],
  pedido: PedidoDeNovaSenhaProvisoria,
): Promise<Resultado<PessoaSemEmail, ErroDaCriacaoDaPessoaSemEmail>> {
  const pessoa = await pessoas.lerPessoa(pedido.fazendaId, pedido.usuarioId);
  if (!pessoa.ok) return pessoa;
  if (pessoa.valor === null) return falha({ codigo: 'pessoa_nao_encontrada' });
  const alcance = await pessoas.lerAlcance(pedido.fazendaId, pedido.usuarioId);
  if (!alcance.ok) return alcance;
  const liberada = podeGerarNovaSenhaProvisoria(alcance.valor);
  return liberada.ok ? sucesso(pessoa.valor) : liberada;
}

export function criarGerarNovaSenhaProvisoria(
  dependencias: DependenciasDaNovaSenhaProvisoria & { readonly relogio: Relogio },
) {
  return async (
    autor: UsuarioParaAutorizar,
    pedido: PedidoDeNovaSenhaProvisoria,
  ): Promise<Resultado<{ readonly codigo: string }, ErroDaCriacaoDaPessoaSemEmail>> => {
    const permitido = podeCriarPessoaSemEmail(autor, pedido.fazendaId);
    if (!permitido.ok) return permitido;
    const pessoa = await conferirAlvoDaNovaSenha(dependencias.pessoas, pedido);
    if (!pessoa.ok) return pessoa;
    const senha = await dependencias.cofre.sortearSenha();
    const atualizada = await dependencias.contas.atualizarSenha(pedido.usuarioId, senha);
    if (!atualizada.ok) return atualizada;
    const encerradas = await dependencias.contas.encerrarSessoes(pedido.usuarioId);
    if (!encerradas.ok) return encerradas;
    const codigo = dependencias.cofre.sortearCodigo();
    const codigoHash = await dependencias.cofre.resumirCodigo(codigo);
    const expiraEm = expiraEmDoCodigoProvisorio(agoraEmTexto(dependencias.relogio), pessoa.valor.perfil);
    const trocado = await dependencias.pessoas.trocarCodigo(pedido.usuarioId, codigoHash, expiraEm);
    return trocado.ok ? sucesso({ codigo }) : trocado;
  };
}
