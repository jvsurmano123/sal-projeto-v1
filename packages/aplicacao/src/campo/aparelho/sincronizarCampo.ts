import { situacaoParaQuemLancou, sucesso, type Resultado } from '@central/dominio';
import type { UsuarioParaAutorizar } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ItemDaFila, MarcacaoDoItem, ResultadoDoEnvio, ServidorDoCampo } from './portas.ts';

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

function marcacaoDoResultado(resultado: ResultadoDoEnvio, enviadoEm: string): ReadonlyArray<MarcacaoDoItem> {
  const { id, situacao, erro } = resultado;
  return situacao === 'nao_processado' ? [] : [{ id, situacao, erro, enviadoEm }];
}

function partes(itens: ReadonlyArray<ItemDaFila>): ReadonlyArray<ReadonlyArray<ItemDaFila>> {
  const total = Math.ceil(itens.length / LANCAMENTOS_POR_ENVIO);
  return Array.from({ length: total }, (_, posicao) =>
    itens.slice(posicao * LANCAMENTOS_POR_ENVIO, (posicao + 1) * LANCAMENTOS_POR_ENVIO),
  );
}

async function horaDoAceite({ cofre, relogio }: DependenciasDeSincronizarCampo, fazendaId: string): Promise<string> {
  const pacote = await cofre.lerPacote(fazendaId);
  const agora = relogio.agora();
  const geradoEm = Date.parse(pacote?.geradoEm ?? '');
  const instante = geradoEm >= agora ? geradoEm + 1 : agora;
  return new Date(instante).toISOString();
}

async function enviarFila(
  dependencias: DependenciasDeSincronizarCampo,
  fazendaId: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  const { cofre, servidor } = dependencias;
  const fila = await cofre.lerFila(fazendaId);
  const aguardando = fila.filter((item) => item.situacao === 'aguardando_envio');
  for (const parte of partes(aguardando)) {
    const enviado = await servidor.registrar(
      fazendaId,
      parte.map(({ lancamento, autorId }) => ({ ...lancamento, autorId })),
    );
    if (!enviado.ok) return enviado;
    const enviadoEm = await horaDoAceite(dependencias, fazendaId);
    await cofre.marcar(enviado.valor.flatMap((resultado) => marcacaoDoResultado(resultado, enviadoEm)));
  }
  return sucesso(null);
}

async function atualizarSituacoes(
  { cofre, relogio }: DependenciasDeSincronizarCampo,
  fazendaId: string,
): Promise<void> {
  const pacote = await cofre.lerPacote(fazendaId);
  const enviadoEm = new Date(relogio.agora()).toISOString();
  const marcacoes = (await cofre.lerFila(fazendaId)).flatMap(({ lancamento, situacao }) => {
    const noServidor = pacote === null ? undefined : situacaoParaQuemLancou(pacote, lancamento.id);
    if (noServidor === undefined || noServidor === situacao) return [];
    return [{ id: lancamento.id, situacao: noServidor, erro: null, enviadoEm }];
  });
  await cofre.marcar(marcacoes);
}

export function criarSincronizarCampo(dependencias: DependenciasDeSincronizarCampo) {
  return async (comando: ComandoDeSincronizarCampo): Promise<Resultado<null, FalhaDeConexao>> => {
    const enviado = await enviarFila(dependencias, comando.fazendaId);
    if (!enviado.ok) return enviado;
    const pacote = await dependencias.servidor.lerPacote(comando.fazendaId, comando.usuario);
    if (!pacote.ok) return pacote;
    await dependencias.cofre.guardarPacote(pacote.valor);
    await atualizarSituacoes(dependencias, comando.fazendaId);
    return sucesso(null);
  };
}
