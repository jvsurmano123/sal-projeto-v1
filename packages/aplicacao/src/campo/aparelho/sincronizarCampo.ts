import type { PacoteDoCampo, Resultado, UsuarioParaAutorizar } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { enviarFila, type DependenciasDoEnvioDaFila } from './envioDaFila.ts';
import type { ServidorDoCampo } from './portas.ts';
import { comPreparo, lerPreparoSeDer } from './preparoNoAparelho.ts';

export type DependenciasDeSincronizarCampo = DependenciasDoEnvioDaFila & { readonly servidor: ServidorDoCampo };

export type ComandoDeSincronizarCampo = {
  readonly fazendaId: string;
  readonly usuario?: UsuarioParaAutorizar | undefined;
};

async function conferirDecididos(
  { cofre, servidor }: DependenciasDeSincronizarCampo,
  pacote: PacoteDoCampo,
): Promise<void> {
  const esperando = (await cofre.lerFila(pacote.fazendaId)).filter(
    ({ lancamento, situacao }) =>
      (situacao === 'aguardando_aprovacao' || situacao === 'em_revisao') &&
      !pacote.eventos.some(({ id }) => id === lancamento.id),
  );
  if (esperando.length === 0) return;
  const lidas = await servidor.lerSituacoes(
    pacote.fazendaId,
    esperando.map(({ lancamento }) => lancamento.id),
  );
  if (!lidas.ok) return;
  await cofre.marcar(
    esperando.flatMap(({ lancamento: { id }, situacao: de }) => {
      const noServidor = lidas.valor.find((lida) => lida.id === id)?.situacao;
      if (noServidor === undefined || noServidor === de) return [];
      return [
        { id, situacao: noServidor, erro: null, enviadoEm: noServidor === 'aceito' ? pacote.geradoEm : null, de },
      ];
    }),
  );
}

export function criarSincronizarCampo(dependencias: DependenciasDeSincronizarCampo) {
  return async ({ fazendaId, usuario }: ComandoDeSincronizarCampo): Promise<Resultado<null, FalhaDeConexao>> => {
    const { cofre, servidor } = dependencias;
    const enviado = await enviarFila(dependencias, fazendaId);
    const aceitosAntes = (await cofre.lerFila(fazendaId))
      .filter(({ situacao }) => situacao === 'aceito')
      .map(({ lancamento }) => lancamento.id);
    const [pacote, preparo] = await Promise.all([
      servidor.lerPacote(fazendaId, usuario),
      lerPreparoSeDer(servidor, fazendaId, usuario),
    ]);
    if (!pacote.ok) return enviado.ok ? pacote : enviado;
    await cofre.guardarPacote(await comPreparo(cofre, pacote.valor, preparo), aceitosAntes);
    await conferirDecididos(dependencias, pacote.valor);
    return enviado;
  };
}
