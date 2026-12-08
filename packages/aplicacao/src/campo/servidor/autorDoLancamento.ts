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
  readonly lancamento: LancamentoDoCampo;
};

export function autorIdDoLancamento(lancamento: LancamentoDoCampo, usuario: UsuarioParaAutorizar): string {
  return lancamento.autorId ?? usuario.id;
}

export function jaGravadoNoPacote(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo, autorId: string): boolean {
  return pacote.eventos.some(({ id, autorId: gravado }) => id === lancamento.id && gravado === autorId);
}

export async function resolverAutor({
  autores,
  usuario,
  aparelhoId,
  lancamento,
}: PedidoDeAutor): Promise<Resultado<Autor, ErroDeRegistrarLancamento>> {
  const autorId = autorIdDoLancamento(lancamento, usuario);
  if (autorId === usuario.id) return { ok: true, valor: { usuario, ativo: true, autorId } };
  const par = await autores.lerParDoAparelho({ aparelhoId, usuarioId: autorId, fazendaId: lancamento.fazendaId });
  if (!par.ok) return par;
  if (par.valor === null || Date.parse(par.valor.registradoEm) >= Date.parse(lancamento.registradoEm)) {
    return falha({ codigo: 'autor_fora_do_aparelho' });
  }
  const lido = await autores.lerAutor(autorId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'autor_de_outra_fazenda' });
  const daFazenda = lido.valor.usuario.vinculos.some(({ fazendaId }) => fazendaId === lancamento.fazendaId);
  if (!daFazenda) return falha({ codigo: 'autor_de_outra_fazenda' });
  return { ok: true, valor: { usuario: lido.valor.usuario, ativo: lido.valor.ativo, autorId } };
}
