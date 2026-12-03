import {
  autorizar,
  criarCadastroDoPasto,
  falha,
  sucesso,
  type CadastroDoPastoInformado,
  type ErroDoCadastroDoPasto,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Relogio } from '../compartilhado/portas.ts';
import type { PastoNaoEncontrado } from './ajusteDoPasto.ts';
import type { LeitorDePastagem, LeitorDoCadastroDaPastagem } from './portas.ts';
import type { ChaveReutilizada, PastoGuardado, RepositorioDePastos } from './portasDoCadastro.ts';

export type DependenciasDoCadastroDosPastos = {
  readonly pastagem: Pick<LeitorDePastagem, 'lerPastos'>;
  readonly cadastro: Pick<LeitorDoCadastroDaPastagem, 'lerRetiros'>;
  readonly pastos: Pick<RepositorioDePastos, 'guardarPasto'>;
  readonly relogio: Relogio;
};

export type ErroDoCadastroDosPastos =
  RecusaNaFazenda | ErroDoCadastroDoPasto | PastoNaoEncontrado | ChaveReutilizada | FalhaDeConexao;

export type PedidoDeGuardarPasto = CadastroDoPastoInformado & {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly pastoNovo: 'sim' | 'nao';
};

export async function guardarPastoConferido(
  dependencias: DependenciasDoCadastroDosPastos,
  pedido: PedidoDeGuardarPasto,
): Promise<Resultado<PastoGuardado, ErroDoCadastroDosPastos>> {
  const { usuario, fazendaId, pastoId } = pedido;
  const autorizado = autorizar(usuario, { tipo: 'cadastrar_pasto' }, { id: fazendaId });
  if (!autorizado.ok) return autorizado;
  const [pastosDaFazenda, retiros] = await Promise.all([
    dependencias.pastagem.lerPastos(fazendaId),
    dependencias.cadastro.lerRetiros(fazendaId),
  ]);
  if (!pastosDaFazenda.ok) return pastosDaFazenda;
  const existe = pastosDaFazenda.valor.some((pasto) => pasto.pastoId === pastoId);
  if (pedido.pastoNovo === 'nao' && !existe) return falha({ codigo: 'pasto_nao_encontrado', fazendaId, pastoId });
  const conferido = criarCadastroDoPasto(pedido, {
    pastoId,
    retiros: retiros.map(({ id }) => id),
    pastosDaFazenda: pastosDaFazenda.valor,
  });
  if (!conferido.ok) return conferido;
  const guardado = await dependencias.pastos.guardarPasto({
    fazendaId,
    pastoId,
    ...conferido.valor,
    autorId: usuario.id,
    registradoEm: dependencias.relogio.agora(),
  });
  return guardado.ok ? sucesso(guardado.valor) : guardado;
}
