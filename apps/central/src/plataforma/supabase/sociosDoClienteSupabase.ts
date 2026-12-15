import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  FalhaDosSocios,
  LigacaoDosSocios,
  PessoaQuePodeSerSocia,
  SocioDoCadastro,
  SociosDoCliente,
} from '../../funcionalidades/cliente-cadastro/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';

const STATUS_SEM_RESPOSTA = 0;

const FALHA_PELO_CODIGO: Readonly<Record<string, FalhaDosSocios['codigo']>> = {
  '42501': 'sem_permissao',
  '23514': 'pessoa_fora_do_cliente',
  '23505': 'pessoa_ja_ligada',
};

type ErroDaRpc = { readonly code?: string };

const LIGAR = 'ligar_socio_do_cliente';

export function falhaDosSocios(erro: ErroDaRpc, status: number): FalhaDosSocios {
  if (status === STATUS_SEM_RESPOSTA) return { codigo: 'sem_conexao' };
  return { codigo: FALHA_PELO_CODIGO[erro.code ?? ''] ?? 'falha_no_servidor' };
}

function campo(valor: unknown, chave: string): unknown {
  return typeof valor === 'object' && valor !== null ? Reflect.get(valor, chave) : undefined;
}

function texto(valor: unknown, chave: string): string | undefined {
  const lido = campo(valor, chave);
  return typeof lido === 'string' && lido.length > 0 ? lido : undefined;
}

function textoOuNulo(valor: unknown, chave: string): string | null | undefined {
  const lido = campo(valor, chave);
  if (lido === null) return null;
  return typeof lido === 'string' && lido.length > 0 ? lido : undefined;
}

function socioDa(linha: unknown): SocioDoCadastro | undefined {
  const socioId = texto(linha, 'socioId');
  const nome = texto(linha, 'nome');
  const usuarioId = textoOuNulo(linha, 'usuarioId');
  const pessoa = textoOuNulo(linha, 'pessoa');
  if (socioId === undefined || nome === undefined || usuarioId === undefined || pessoa === undefined) return undefined;
  return { socioId, nome, usuarioId, pessoa };
}

function pessoaDa(linha: unknown): PessoaQuePodeSerSocia | undefined {
  const usuarioId = texto(linha, 'usuarioId');
  const nome = texto(linha, 'nome');
  return usuarioId === undefined || nome === undefined ? undefined : { usuarioId, nome };
}

function lista<T>(valor: unknown, ler: (linha: unknown) => T | undefined): ReadonlyArray<T> | undefined {
  if (!Array.isArray(valor)) return undefined;
  const lidas: T[] = [];
  for (const linha of valor) {
    const lida = ler(linha);
    if (lida === undefined) return undefined;
    lidas.push(lida);
  }
  return lidas;
}

export function sociosDaResposta(resposta: unknown): SociosDoCliente | undefined {
  const socios = lista(campo(resposta, 'socios'), socioDa);
  const pessoas = lista(campo(resposta, 'pessoas'), pessoaDa);
  return socios === undefined || pessoas === undefined ? undefined : { socios, pessoas };
}

export async function lerSociosDoCliente(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<SociosDoCliente, FalhaDosSocios>> {
  const resposta = await cliente.rpc('socios_do_cliente_da_fazenda', { p_fazenda_id: fazendaId });
  if (resposta.error !== null) return falha(falhaDosSocios(resposta.error, resposta.status));
  const lidos = sociosDaResposta(resposta.data);
  return lidos === undefined ? falha({ codigo: 'falha_no_servidor' }) : sucesso(lidos);
}

function chamarLigar(cliente: ClienteSupabase, socioId: string, usuarioId: string | null) {
  return cliente.rpc(
    LIGAR,
    usuarioId === null ? { p_socio_id: socioId } : { p_socio_id: socioId, p_usuario_id: usuarioId },
  );
}

export function criarSociosDoClienteSupabase(cliente: ClienteSupabase): LigacaoDosSocios {
  return {
    ler: (fazendaId) => lerSociosDoCliente(cliente, fazendaId),
    ligar: async ({ socioId, usuarioId }) => {
      const resposta = await chamarLigar(cliente, socioId, usuarioId);
      if (resposta.error !== null) return falha(falhaDosSocios(resposta.error, resposta.status));
      return sucesso(null);
    },
  };
}
