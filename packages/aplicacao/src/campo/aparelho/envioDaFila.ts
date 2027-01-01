import {
  falha,
  motivoParaEsperar,
  semParados,
  sucesso,
  type LancamentosParados,
  type MotivoDaParada,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ItemDaFila, ResultadoDoEnvio, ServidorDoCampo } from './portas.ts';

export type DependenciasDoEnvioDaFila = {
  readonly cofre: CofreDoCampo;
  readonly servidor: Pick<ServidorDoCampo, 'registrar'>;
  readonly relogio: Relogio;
};

type Parte = ReadonlyArray<ItemDaFila>;

type Andamento = {
  readonly parados: LancamentosParados;
  readonly posicoes: ReadonlyMap<string, number>;
  readonly adiadas: Parte[];
  seguidas: number;
  houveSucesso: boolean;
  falhou: FalhaDeConexao | null;
};

type Envio = {
  readonly dependencias: DependenciasDoEnvioDaFila;
  readonly fazendaId: string;
  readonly andamento: Andamento;
};

const LANCAMENTOS_POR_ENVIO = 40;
const FALHAS_SOZINHAS_PARA_ADIAR = 3;
const METADES = 2;
const AUTOR_FORA_DO_APARELHO = 'autor_fora_do_aparelho';
const DIAS_ESPERANDO_O_RECUSADO = 7;
const UM_DIA_EM_MS = 86_400_000;

function partes(itens: Parte): ReadonlyArray<Parte> {
  const total = Math.ceil(itens.length / LANCAMENTOS_POR_ENVIO);
  return Array.from({ length: total }, (_, posicao) =>
    itens.slice(posicao * LANCAMENTOS_POR_ENVIO, (posicao + 1) * LANCAMENTOS_POR_ENVIO),
  );
}

const idDe = ({ lancamento }: ItemDaFila): string => lancamento.id;

function paradosAntesDe(item: ItemDaFila, { parados, posicoes }: Andamento): LancamentosParados {
  const posicao = posicoes.get(idDe(item)) ?? 0;
  const anteriores = [...parados.emEspera].filter(([id]) => (posicoes.get(id) ?? 0) < posicao);
  return { recusados: parados.recusados, emEspera: new Map(anteriores) };
}

function semOsDependentes(parte: Parte, andamento: Andamento): Parte {
  return parte.filter((item) => {
    const espera = motivoParaEsperar(item.lancamento, paradosAntesDe(item, andamento));
    if (espera !== null) andamento.parados[espera].set(idDe(item), item.lancamento);
    return espera === null;
  });
}

function motivoDaResposta(
  item: ItemDaFila,
  { situacao, erro }: ResultadoDoEnvio,
  andamento: Andamento,
): MotivoDaParada | null {
  if (situacao === 'recusado') return 'recusados';
  if (situacao !== 'nao_processado') return null;
  if (erro?.codigo === AUTOR_FORA_DO_APARELHO) return 'recusados';
  return motivoParaEsperar(item.lancamento, paradosAntesDe(item, andamento)) ?? 'emEspera';
}

function anotarParados(parte: Parte, resultados: ReadonlyArray<ResultadoDoEnvio>, andamento: Andamento): void {
  const porId = new Map(resultados.map((resultado) => [resultado.id, resultado]));
  for (const item of parte) {
    const resultado = porId.get(idDe(item));
    const parada = resultado === undefined ? null : motivoDaResposta(item, resultado, andamento);
    if (parada !== null) andamento.parados[parada].set(idDe(item), item.lancamento);
  }
}

async function enviarParte(envio: Envio, parte: Parte): Promise<Resultado<null, FalhaDeConexao>> {
  const { cofre, servidor, relogio } = envio.dependencias;
  const enviado = await servidor.registrar(
    envio.fazendaId,
    parte.map(({ lancamento, autorId }) => ({ ...lancamento, autorId })),
  );
  if (!enviado.ok) return enviado;
  await cofre.marcarEnviados(envio.fazendaId, enviado.valor, new Date(relogio.agora()).toISOString());
  anotarParados(parte, enviado.valor, envio.andamento);
  return sucesso(null);
}

function parar(envio: Envio, parte: Parte, erro: FalhaDeConexao): void {
  const { andamento } = envio;
  andamento.falhou ??= erro;
  for (const item of parte) andamento.parados.emEspera.set(idDe(item), item.lancamento);
}

async function separarODefeituoso(envio: Envio, parte: Parte, erro: FalhaDeConexao): Promise<void> {
  const { andamento } = envio;
  if (parte.length === 1) {
    andamento.seguidas += 1;
    parar(envio, parte, erro);
    return;
  }
  if (andamento.seguidas >= FALHAS_SOZINHAS_PARA_ADIAR) {
    andamento.adiadas.push(parte);
    parar(envio, parte, erro);
    return;
  }
  const meio = Math.ceil(parte.length / METADES);
  await enviarSeparando(envio, parte.slice(0, meio));
  await enviarSeparando(envio, parte.slice(meio));
}

async function enviarSeparando(envio: Envio, itens: Parte): Promise<void> {
  const { andamento } = envio;
  if (andamento.falhou?.codigo === 'sem_conexao') return;
  const parte = semOsDependentes(itens, andamento);
  if (parte.length === 0) return;
  const enviada = await enviarParte(envio, parte);
  if (enviada.ok) {
    andamento.seguidas = 0;
    andamento.houveSucesso = true;
    return;
  }
  if (enviada.erro.codigo === 'sem_conexao') andamento.falhou = enviada.erro;
  else await separarODefeituoso(envio, parte, enviada.erro);
}

async function voltarNasAdiadas(envio: Envio): Promise<void> {
  const { andamento } = envio;
  if (!andamento.houveSucesso) return;
  for (const parte of andamento.adiadas.splice(0)) {
    for (const item of parte) andamento.parados.emEspera.delete(idDe(item));
    andamento.seguidas = 0;
    await enviarSeparando(envio, parte);
  }
}

function recusadosEsperandoAcao(fila: Parte, agora: number): Parte {
  const reenviados = new Set(fila.map(({ lancamento }) => lancamento.corrigeEventoId));
  return fila.filter(({ lancamento, situacao, recusadoEm = lancamento.registradoEm }) => {
    if (situacao !== 'recusado' && situacao !== 'rejeitado') return false;
    const espera = agora - Date.parse(recusadoEm);
    return espera < DIAS_ESPERANDO_O_RECUSADO * UM_DIA_EM_MS && !reenviados.has(lancamento.id);
  });
}

export async function enviarFila(
  dependencias: DependenciasDoEnvioDaFila,
  fazendaId: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  const fila = await dependencias.cofre.lerFila(fazendaId);
  const aguardando = fila.filter(({ situacao }) => situacao === 'aguardando_envio');
  const parados = semParados();
  for (const item of recusadosEsperandoAcao(fila, dependencias.relogio.agora()))
    parados.recusados.set(idDe(item), item.lancamento);
  const andamento: Andamento = {
    parados,
    posicoes: new Map(aguardando.map((item, posicao) => [idDe(item), posicao])),
    adiadas: [],
    seguidas: 0,
    houveSucesso: false,
    falhou: null,
  };
  const envio = { dependencias, fazendaId, andamento };
  for (const parte of partes(aguardando)) await enviarSeparando(envio, parte);
  await voltarNasAdiadas(envio);
  return andamento.falhou === null ? sucesso(null) : falha(andamento.falhou);
}
