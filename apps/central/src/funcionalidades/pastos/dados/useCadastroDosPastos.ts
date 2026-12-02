import type { ComandoDeAlterarCadastroDoPasto, ComandoDeCadastrarPasto } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { useMemo } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type PedidoDoPasto = Omit<ComandoDeCadastrarPasto, 'usuario' | 'fazendaId'>;

export type PedidoDeAlteracao = Omit<ComandoDeAlterarCadastroDoPasto, 'usuario' | 'fazendaId'>;

export function useCadastroDosPastos({
  usuario,
  fazendaId,
}: {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
}) {
  const casos = useCasosDeUso();
  return useMemo(() => {
    const contexto = { usuario, fazendaId };
    return {
      cadastrar: (pedido: PedidoDoPasto) => casos.cadastrarPasto({ ...contexto, ...pedido }),
      alterar: (pedido: PedidoDeAlteracao) => casos.alterarCadastroDoPasto({ ...contexto, ...pedido }),
      inativar: (pastoIds: ReadonlyArray<string>) => casos.inativarPastos({ ...contexto, pastoIds }),
    };
  }, [casos, usuario, fazendaId]);
}

export type AcoesDoCadastroDosPastos = ReturnType<typeof useCadastroDosPastos>;
