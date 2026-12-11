import type { EstoqueDoEscritorio } from '@central/aplicacao';
import { autorizar, type UsuarioParaAutorizar } from '@central/dominio';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type AjusteDoEstoque = 'nao' | 'direto' | 'com_aprovacao';

export type PermissoesDoEstoque = {
  readonly usuarioId: string;
  readonly lancaEntrada: boolean;
  readonly ajuste: AjusteDoEstoque;
  readonly veReais: 'sim' | 'nao';
};

export type EstoqueParaLancar =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'so_leitura' }
  | { readonly tipo: 'falhou'; readonly codigo: string }
  | { readonly tipo: 'pronto'; readonly permissoes: PermissoesDoEstoque; readonly estoque: EstoqueDoEscritorio };

type CasosDeUso = ReturnType<typeof useCasosDeUso>;

export function permissoesDoEstoque(usuario: UsuarioParaAutorizar, fazendaId: string): PermissoesDoEstoque {
  const fazenda = { id: fazendaId };
  const lancaEntrada = autorizar(usuario, { tipo: 'lancar_entrada_e_baixa_de_insumo' }, fazenda).ok;
  const ajuste = autorizar(usuario, { tipo: 'ajustar_estoque' }, fazenda);
  const decisao: AjusteDoEstoque = ajuste.ok
    ? ajuste.valor.decisao === 'pode_com_aprovacao'
      ? 'com_aprovacao'
      : 'direto'
    : 'nao';
  return {
    usuarioId: usuario.id,
    lancaEntrada,
    ajuste: decisao,
    veReais: lancaEntrada && autorizar(usuario, { tipo: 'ver_valores_em_reais' }, fazenda).ok ? 'sim' : 'nao',
  };
}

async function lerParaLancar(casos: CasosDeUso, fazendaId: string): Promise<EstoqueParaLancar> {
  const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
  if (!usuario.ok) return { tipo: 'so_leitura' };
  const permissoes = permissoesDoEstoque(usuario.valor, fazendaId);
  if (!permissoes.lancaEntrada && permissoes.ajuste === 'nao') return { tipo: 'so_leitura' };
  const estoque = await casos.lerEstoqueDoEscritorio(fazendaId);
  return estoque.ok
    ? { tipo: 'pronto', permissoes, estoque: estoque.valor }
    : { tipo: 'falhou', codigo: estoque.erro.codigo };
}

export function useEstoqueParaLancar(fazendaId: string, geracao: number): EstoqueParaLancar {
  const casos = useCasosDeUso();
  const [lido, setLido] = useState<{ readonly fazendaId: string; readonly estado: EstoqueParaLancar }>();

  useEffect(() => {
    let ativo = true;
    void lerParaLancar(casos, fazendaId).then((estado) => {
      if (ativo) setLido({ fazendaId, estado });
    });
    return () => {
      ativo = false;
    };
  }, [casos, fazendaId, geracao]);

  return lido?.fazendaId === fazendaId ? lido.estado : { tipo: 'carregando' };
}
