import {
  falha,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { AutoresDoCampo, ErroDeRegistrarLancamento } from './portas.ts';

export type Autor = {
  readonly usuario: UsuarioParaAutorizar;
  readonly ativo: boolean;
  readonly autorId: string;
};

type PedidoDeAutor = {
  readonly autores: AutoresDoCampo;
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly segredoHash: string | null;
  readonly lancamento: LancamentoDoCampo;
};

type PedidoDePares = {
  readonly autores: AutoresDoCampo;
  readonly aparelhoId: string;
  readonly usuarioId: string;
  readonly autorId: string;
  readonly fazendaId: string;
  readonly segredoHash: string;
};

export function autorIdDoLancamento(lancamento: LancamentoDoCampo, usuario: UsuarioParaAutorizar): string {
  return lancamento.autorId ?? usuario.id;
}

export function jaGravadoNoPacote(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo, autorId: string): boolean {
  return pacote.eventos.some(({ id, autorId: gravado }) => id === lancamento.id && gravado === autorId);
}

export function autorParaGravacao(
  { usuario, lancamento }: { readonly usuario: UsuarioParaAutorizar; readonly lancamento: LancamentoDoCampo },
  autor: Resultado<Autor, ErroDeRegistrarLancamento>,
): Autor {
  if (autor.ok) return autor.valor;
  return { usuario, ativo: true, autorId: autorIdDoLancamento(lancamento, usuario) };
}

async function paresDoAparelho({
  autores,
  aparelhoId,
  usuarioId,
  autorId,
  fazendaId,
  segredoHash,
}: PedidoDePares): Promise<Resultado<{ readonly registradoEm: string } | null, ErroDeRegistrarLancamento>> {
  const parDoAutor = await autores.lerParDoAparelho({ aparelhoId, usuarioId: autorId, fazendaId });
  if (!parDoAutor.ok) return parDoAutor;
  const parDaSessao = await autores.lerParDoAparelho({ aparelhoId, usuarioId, fazendaId });
  if (!parDaSessao.ok) return parDaSessao;
  const autor = parDoAutor.valor;
  const sessao = parDaSessao.valor;
  if (autor === null || sessao === null) return { ok: true, valor: null };
  if (autor.segredoHash !== segredoHash || sessao.segredoHash !== segredoHash) return { ok: true, valor: null };
  return { ok: true, valor: { registradoEm: autor.registradoEm } };
}

type AutorDaFazenda = { readonly usuario: UsuarioParaAutorizar; readonly ativo: boolean };

async function autorDaFazenda(
  autores: AutoresDoCampo,
  autorId: string,
  fazendaId: string,
): Promise<Resultado<AutorDaFazenda, ErroDeRegistrarLancamento>> {
  const lido = await autores.lerAutor(autorId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'autor_de_outra_fazenda' });
  const daFazenda = lido.valor.usuario.vinculos.some((vinculo) => vinculo.fazendaId === fazendaId);
  if (!daFazenda) return falha({ codigo: 'autor_de_outra_fazenda' });
  return { ok: true, valor: { usuario: lido.valor.usuario, ativo: lido.valor.ativo } };
}

export async function resolverAutor({
  autores,
  usuario,
  aparelhoId,
  segredoHash,
  lancamento,
}: PedidoDeAutor): Promise<Resultado<Autor, ErroDeRegistrarLancamento>> {
  const autorId = autorIdDoLancamento(lancamento, usuario);
  if (autorId === usuario.id) return { ok: true, valor: { usuario, ativo: true, autorId } };
  if (segredoHash === null || segredoHash === '') return falha({ codigo: 'autor_fora_do_aparelho' });
  const pares = await paresDoAparelho({
    autores,
    aparelhoId,
    usuarioId: usuario.id,
    autorId,
    fazendaId: lancamento.fazendaId,
    segredoHash,
  });
  if (!pares.ok) return pares;
  if (pares.valor === null) return falha({ codigo: 'autor_fora_do_aparelho' });
  if (Date.parse(pares.valor.registradoEm) >= Date.parse(lancamento.registradoEm)) {
    return falha({ codigo: 'autor_fora_do_aparelho' });
  }
  const autor = await autorDaFazenda(autores, autorId, lancamento.fazendaId);
  if (!autor.ok) return autor;
  return { ok: true, valor: { ...autor.valor, autorId } };
}
