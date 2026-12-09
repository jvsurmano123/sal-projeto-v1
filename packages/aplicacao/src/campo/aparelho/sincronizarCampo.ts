import { sucesso, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ItemDaFila, MarcacaoDoItem, ResultadoDoEnvio, ServidorDoCampo } from './portas.ts';

export type DependenciasDeSincronizarCampo = {
  readonly cofre: CofreDoCampo;
  readonly servidor: ServidorDoCampo;
  readonly relogio: Relogio;
};

export type ComandoDeSincronizarCampo = { readonly fazendaId: string };

const LANCAMENTOS_POR_ENVIO = 25;

function situacaoNaFila(resultado: ResultadoDoEnvio): ResultadoDoEnvio['situacao'] | 'aguardando_revisao' {
  if (resultado.situacao === 'recusado' && resultado.erro?.codigo === 'autor_desativado') return 'aguardando_revisao';
  return resultado.situacao;
}

function marcacaoDoResultado(resultado: ResultadoDoEnvio, enviadoEm: string): ReadonlyArray<MarcacaoDoItem> {
  const { id, erro } = resultado;
  const situacao = situacaoNaFila(resultado);
  return situacao === 'nao_processado' ? [] : [{ id, situacao, erro, enviadoEm }];
}

function partes(itens: ReadonlyArray<ItemDaFila>): ReadonlyArray<ReadonlyArray<ItemDaFila>> {
  const total = Math.ceil(itens.length / LANCAMENTOS_POR_ENVIO);
  return Array.from({ length: total }, (_, posicao) =>
    itens.slice(posicao * LANCAMENTOS_POR_ENVIO, (posicao + 1) * LANCAMENTOS_POR_ENVIO),
  );
}

async function enviarFila(
  { cofre, servidor, relogio }: DependenciasDeSincronizarCampo,
  fazendaId: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  const fila = await cofre.lerFila(fazendaId);
  const aguardando = fila.filter((item) => item.situacao === 'aguardando_envio');
  for (const parte of partes(aguardando)) {
    const enviado = await servidor.registrar(
      fazendaId,
      parte.map(({ lancamento, autorId }) => ({ ...lancamento, autorId })),
    );
    if (!enviado.ok) return enviado;
    const enviadoEm = new Date(relogio.agora()).toISOString();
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
    const noServidor = pacote?.eventos.find(({ id }) => id === lancamento.id)?.situacao;
    if (noServidor === undefined || noServidor === situacao) return [];
    return [{ id: lancamento.id, situacao: noServidor, erro: null, enviadoEm }];
  });
  await cofre.marcar(marcacoes);
}

export function criarSincronizarCampo(dependencias: DependenciasDeSincronizarCampo) {
  return async (comando: ComandoDeSincronizarCampo): Promise<Resultado<null, FalhaDeConexao>> => {
    const enviado = await enviarFila(dependencias, comando.fazendaId);
    if (!enviado.ok) return enviado;
    const pacote = await dependencias.servidor.lerPacote(comando.fazendaId);
    if (!pacote.ok) return pacote;
    await dependencias.cofre.guardarPacote(pacote.valor);
    await atualizarSituacoes(dependencias, comando.fazendaId);
    return sucesso(null);
  };
}
