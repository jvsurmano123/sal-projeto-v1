import {
  decidirAceiteDoConvite,
  decidirNovoConvite,
  decidirRevogacaoDoConvite,
  decidirValidadeDoConvite,
  falha,
  sucesso,
  type PedidoDeConvite,
  type RecusaDoAceite,
  type RecusaDoConvite,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type {
  CofreDeTokens,
  ContasDeAcesso,
  ConviteAberto,
  ConviteCriado,
  DetalhesDoConvite,
  FalhaDaConta,
  FalhaDaGravacaoDoConvite,
  FalhaDoLogin,
  RepositorioDeConvites,
} from '../portas.ts';

export type DependenciasDosConvites = {
  readonly convites: RepositorioDeConvites;
  readonly cofre: CofreDeTokens;
  readonly contas: ContasDeAcesso;
  readonly relogio: Relogio;
};

export type ErroDeConvidar = RecusaDoConvite | FalhaDaGravacaoDoConvite;
export type ErroDoAceite = RecusaDoAceite | FalhaDaConta | FalhaDoLogin | FalhaDaGravacaoDoConvite;

const agoraEmTexto = (relogio: Relogio) => new Date(relogio.agora()).toISOString();

export function mascararEmail(email: string): string {
  const [nome = '', dominio = ''] = email.split('@');
  return `${nome.slice(0, 1)}${'•'.repeat(Math.max(nome.length - 1, 1))}@${dominio}`;
}

function abrir(convite: DetalhesDoConvite): ConviteAberto {
  return {
    quemConvidou: convite.quemConvidou,
    lugar: convite.lugar,
    alvo: convite.alvo,
    nomesDosRetiros: convite.nomesDosRetiros,
    emailMascarado: mascararEmail(convite.email),
    expiraEm: convite.expiraEm,
  };
}

export function criarConvidarPessoa(dependencias: Omit<DependenciasDosConvites, 'contas'>) {
  return async (
    autor: UsuarioParaAutorizar,
    pedido: PedidoDeConvite,
  ): Promise<Resultado<ConviteCriado, ErroDeConvidar>> => {
    const decidido = decidirNovoConvite(pedido, { autor, agora: agoraEmTexto(dependencias.relogio) });
    if (!decidido.ok) return decidido;
    const { token, resumo } = await dependencias.cofre.sortear();
    const gravado = await dependencias.convites.criar(autor.id, decidido.valor, resumo);
    if (!gravado.ok) return gravado;
    return sucesso({ id: decidido.valor.id, token, expiraEm: decidido.valor.expiraEm });
  };
}

export function criarRevogarConvite(dependencias: Pick<DependenciasDosConvites, 'convites'>) {
  return async (
    autor: UsuarioParaAutorizar,
    pedido: { readonly id: string; readonly versao: number },
  ): Promise<Resultado<{ readonly id: string; readonly versao: number }, ErroDeConvidar>> => {
    const atual = await dependencias.convites.lerPeloId(pedido.id);
    if (!atual.ok) return atual;
    if (atual.valor !== null && atual.valor.versao !== pedido.versao)
      return falha({ codigo: 'registro_desatualizado' });
    const decidido = decidirRevogacaoDoConvite(atual.valor, autor);
    if (!decidido.ok) return decidido;
    const gravado = await dependencias.convites.revogar(autor.id, pedido.id, pedido.versao);
    return gravado.ok ? sucesso({ id: pedido.id, versao: decidido.valor.versao }) : gravado;
  };
}

async function lerValido(
  dependencias: Omit<DependenciasDosConvites, 'contas'>,
  token: string,
): Promise<Resultado<DetalhesDoConvite, ErroDoAceite>> {
  const lido = await dependencias.convites.lerPeloResumo(await dependencias.cofre.resumir(token));
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'convite_invalido' });
  const valido = decidirValidadeDoConvite(lido.valor, agoraEmTexto(dependencias.relogio));
  return valido.ok ? sucesso(lido.valor) : valido;
}

export function criarAbrirConvite(dependencias: Omit<DependenciasDosConvites, 'contas'>) {
  return async (token: string): Promise<Resultado<ConviteAberto, ErroDoAceite>> => {
    const lido = await lerValido(dependencias, token);
    return lido.ok ? sucesso(abrir(lido.valor)) : lido;
  };
}

async function contaParaAceitar(
  dependencias: DependenciasDosConvites,
  email: string,
  senha: string,
): Promise<Resultado<{ readonly id: string; readonly criada: boolean }, ErroDoAceite>> {
  const conta = await dependencias.contas.criarConta(email, senha);
  if (conta.ok) return sucesso({ id: conta.valor, criada: true });
  if (conta.erro.codigo !== 'conta_existente') return conta;
  const entrou = await dependencias.contas.entrar(email, senha);
  return entrou.ok ? sucesso({ id: entrou.valor, criada: false }) : entrou;
}

export function criarAceitarConvite(dependencias: DependenciasDosConvites) {
  return async (pedido: {
    readonly token: string;
    readonly nome: string;
    readonly senha: string;
  }): Promise<Resultado<{ readonly email: string }, ErroDoAceite>> => {
    const lido = await dependencias.convites.lerPeloResumo(await dependencias.cofre.resumir(pedido.token));
    if (!lido.ok) return lido;
    const agora = agoraEmTexto(dependencias.relogio);
    const decidido = decidirAceiteDoConvite(lido.valor, { nome: pedido.nome, senha: pedido.senha, agora });
    if (!decidido.ok) return decidido;
    const conta = await contaParaAceitar(dependencias, decidido.valor.email, pedido.senha);
    if (!conta.ok) return conta;
    const gravado = await dependencias.convites.aceitar(decidido.valor.id, conta.valor.id, pedido.nome.trim());
    if (!gravado.ok && conta.valor.criada) await dependencias.contas.desfazerConta(conta.valor.id);
    return gravado.ok ? sucesso({ email: decidido.valor.email }) : gravado;
  };
}
