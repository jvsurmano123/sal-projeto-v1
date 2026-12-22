import {
  eventoJaNoPacote,
  sucesso,
  type PacoteDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ItemDaFila, ServidorDoCampo } from './portas.ts';

export type DependenciasDeSincronizarCampo = {
  readonly cofre: CofreDoCampo;
  readonly servidor: ServidorDoCampo;
  readonly relogio: Relogio;
};

export type ComandoDeSincronizarCampo = {
  readonly fazendaId: string;
  readonly usuario?: UsuarioParaAutorizar | undefined;
};

const LANCAMENTOS_POR_ENVIO = 25;

function partes(itens: ReadonlyArray<ItemDaFila>): ReadonlyArray<ReadonlyArray<ItemDaFila>> {
  const total = Math.ceil(itens.length / LANCAMENTOS_POR_ENVIO);
  return Array.from({ length: total }, (_, posicao) =>
    itens.slice(posicao * LANCAMENTOS_POR_ENVIO, (posicao + 1) * LANCAMENTOS_POR_ENVIO),
  );
}

async function enviarParte(
  { cofre, servidor, relogio }: DependenciasDeSincronizarCampo,
  fazendaId: string,
  parte: ReadonlyArray<ItemDaFila>,
): Promise<Resultado<null, FalhaDeConexao>> {
  const enviado = await servidor.registrar(
    fazendaId,
    parte.map(({ lancamento, autorId }) => ({ ...lancamento, autorId })),
  );
  if (!enviado.ok) return enviado;
  await cofre.marcarEnviados(fazendaId, enviado.valor, new Date(relogio.agora()).toISOString());
  return sucesso(null);
}

async function enviarFila(
  dependencias: DependenciasDeSincronizarCampo,
  fazendaId: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  const fila = await dependencias.cofre.lerFila(fazendaId);
  const aguardando = fila.filter((item) => item.situacao === 'aguardando_envio');
  let primeiraFalha: Resultado<null, FalhaDeConexao> = sucesso(null);
  for (const parte of partes(aguardando)) {
    const enviada = await enviarParte(dependencias, fazendaId, parte);
    if (enviada.ok) continue;
    if (primeiraFalha.ok) primeiraFalha = enviada;
    if (enviada.erro.codigo === 'sem_conexao') return primeiraFalha;
  }
  return primeiraFalha;
}

async function conferirDecididos(
  { cofre, servidor }: DependenciasDeSincronizarCampo,
  pacote: PacoteDoCampo,
): Promise<void> {
  const esperando = (await cofre.lerFila(pacote.fazendaId)).filter(
    ({ lancamento, situacao }) =>
      (situacao === 'aguardando_aprovacao' || situacao === 'em_revisao') && !eventoJaNoPacote(pacote, lancamento.id),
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
    const pacote = await servidor.lerPacote(fazendaId, usuario);
    if (!pacote.ok) return enviado.ok ? pacote : enviado;
    await cofre.guardarPacote(pacote.valor, aceitosAntes);
    await conferirDecididos(dependencias, pacote.valor);
    return enviado;
  };
}
