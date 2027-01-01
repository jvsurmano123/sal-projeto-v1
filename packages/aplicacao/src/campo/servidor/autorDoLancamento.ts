import {
  eventoJaNoPacote,
  falha,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type {
  AutoresDoCampo,
  ComandoDeRegistrarLancamento,
  ErroDeRegistrarLancamento,
  RepositorioDosLancamentos,
} from './portas.ts';

export type Autor = {
  readonly usuario: UsuarioParaAutorizar;
  readonly ativo: boolean;
  readonly vinculoInativo: boolean;
  readonly desativadoEm?: string;
  readonly autorId: string;
  readonly autorDeclarado?: string;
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
  readonly segredoHash: string | null;
  readonly registradoEm: string;
};

export function autorIdDoLancamento(lancamento: LancamentoDoCampo, usuario: UsuarioParaAutorizar): string {
  return lancamento.autorId ?? usuario.id;
}

export function jaGravadoNoPacote(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo): boolean {
  return eventoJaNoPacote(pacote, lancamento.id);
}

export async function jaRegistradoPeloAutor(
  lancamentos: Pick<RepositorioDosLancamentos, 'lerParaDecidir'>,
  { usuario, lancamento }: Pick<ComandoDeRegistrarLancamento, 'usuario' | 'lancamento'>,
): Promise<Resultado<boolean, ErroDeRegistrarLancamento>> {
  const lido = await lancamentos.lerParaDecidir(lancamento.fazendaId, lancamento.id);
  if (!lido.ok) return lido;
  return { ok: true, valor: lido.valor?.autorId === autorIdDoLancamento(lancamento, usuario) };
}

export function autorParaGravacao(
  { usuario, lancamento }: { readonly usuario: UsuarioParaAutorizar; readonly lancamento: LancamentoDoCampo },
  autor: Resultado<Autor, ErroDeRegistrarLancamento>,
): Autor {
  if (autor.ok) return autor.valor;
  return { usuario, ativo: true, vinculoInativo: false, autorId: autorIdDoLancamento(lancamento, usuario) };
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

type AutorDaFazenda = {
  readonly usuario: UsuarioParaAutorizar;
  readonly ativo: boolean;
  readonly vinculoInativo: boolean;
  readonly desativadoEm?: string;
};

async function autorDaFazenda(
  autores: AutoresDoCampo,
  autorId: string,
  fazendaId: string,
): Promise<Resultado<AutorDaFazenda, ErroDeRegistrarLancamento>> {
  const lido = await autores.lerAutor(autorId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'autor_de_outra_fazenda' });
  const daFazenda = lido.valor.usuario.vinculos.some((vinculo) => vinculo.fazendaId === fazendaId);
  if (!daFazenda && !lido.valor.vinculosInativos.includes(fazendaId)) {
    return falha({ codigo: 'autor_de_outra_fazenda' });
  }
  const desativadoEm = lido.valor.usuario.vinculosInativosEm?.[fazendaId];
  return {
    ok: true,
    valor: {
      usuario: lido.valor.usuario,
      ativo: lido.valor.ativo,
      vinculoInativo: !daFazenda,
      ...(desativadoEm === undefined ? {} : { desativadoEm }),
    },
  };
}

async function parValido(pedido: PedidoDePares): Promise<Resultado<boolean, ErroDeRegistrarLancamento>> {
  if (pedido.segredoHash === null || pedido.segredoHash === '') return { ok: true, valor: false };
  const pares = await paresDoAparelho(pedido);
  if (!pares.ok) return pares;
  if (pares.valor === null) return { ok: true, valor: false };
  return { ok: true, valor: Date.parse(pares.valor.registradoEm) < Date.parse(pedido.registradoEm) };
}

function autorDaSessao(usuario: UsuarioParaAutorizar, fazendaId: string, autorId: string): Autor {
  const temVinculoAtivo = usuario.vinculos.some((vinculo) => vinculo.fazendaId === fazendaId);
  const vinculoInativo = !temVinculoAtivo && (usuario.vinculosInativos ?? []).includes(fazendaId);
  const desativadoEm = vinculoInativo ? usuario.vinculosInativosEm?.[fazendaId] : undefined;
  return { usuario, ativo: true, vinculoInativo, ...(desativadoEm === undefined ? {} : { desativadoEm }), autorId };
}

function autorSemPar(
  usuario: UsuarioParaAutorizar,
  autor: AutorDaFazenda,
  autorId: string,
): Resultado<Autor, ErroDeRegistrarLancamento> {
  if (autor.vinculoInativo) {
    return {
      ok: true,
      valor: {
        usuario,
        ativo: true,
        vinculoInativo: true,
        ...(autor.desativadoEm === undefined ? {} : { desativadoEm: autor.desativadoEm }),
        autorId: usuario.id,
        autorDeclarado: autorId,
      },
    };
  }
  if (autor.ativo) return falha({ codigo: 'autor_fora_do_aparelho' });
  return {
    ok: true,
    valor: { usuario, ativo: false, vinculoInativo: false, autorId: usuario.id, autorDeclarado: autorId },
  };
}

export async function resolverAutor({
  autores,
  usuario,
  aparelhoId,
  segredoHash,
  lancamento,
}: PedidoDeAutor): Promise<Resultado<Autor, ErroDeRegistrarLancamento>> {
  const autorId = autorIdDoLancamento(lancamento, usuario);
  if (autorId === usuario.id) return { ok: true, valor: autorDaSessao(usuario, lancamento.fazendaId, autorId) };
  const autor = await autorDaFazenda(autores, autorId, lancamento.fazendaId);
  if (!autor.ok) return autor;
  const par = await parValido({
    autores,
    aparelhoId,
    usuarioId: usuario.id,
    autorId,
    fazendaId: lancamento.fazendaId,
    segredoHash,
    registradoEm: lancamento.registradoEm,
  });
  if (!par.ok) return par;
  if (!par.valor) return autorSemPar(usuario, autor.valor, autorId);
  return { ok: true, valor: { ...autor.valor, autorId } };
}
