import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

export type EntradaDoExtrato = {
  readonly usuarioId: string;
  readonly clienteId: string;
  readonly competencia: string;
};

export type ExtratoDaParte = {
  readonly dia: string;
  readonly visitaId: string | null;
  readonly categoria: string;
  readonly valor: number;
  readonly fotoRef: string | null;
};

export type FalhaDoExtrato = { readonly codigo: string };

const CODIGO_SEM_PERMISSAO = '42501';

export async function lerExtratoDoCliente(
  cliente: ClienteDoServidor,
  entrada: EntradaDoExtrato,
): Promise<Resultado<ReadonlyArray<ExtratoDaParte>, FalhaDoExtrato>> {
  const { data, error } = await cliente.rpc('ler_extrato_do_cliente', {
    p_usuario_id: entrada.usuarioId,
    p_cliente_id: entrada.clienteId,
    p_competencia: entrada.competencia,
  });
  if (error !== null) {
    return falha({ codigo: error.code === CODIGO_SEM_PERMISSAO ? 'sem_permissao_para_valores' : 'falha_no_servidor' });
  }
  return sucesso(
    data.map((linha) => ({
      dia: linha.dia,
      visitaId: linha.visita_id,
      categoria: linha.categoria,
      valor: linha.valor,
      fotoRef: linha.foto_ref,
    })),
  );
}
