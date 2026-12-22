import { falha, sucesso, type Resultado, type SituacaoNaFila } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import {
  fotoDoNovoLancamento,
  lerFotosClassificadas,
  type DependenciasDeLerFotos,
  type ErroDaFoto,
  type FotoNoAparelho,
  type FotoPendente,
  type ServidorDeFotos,
} from './fotosDoCampo.ts';

export type DependenciasDeEnviarFotos = DependenciasDeLerFotos & {
  readonly servidor: ServidorDeFotos;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type ComandoDeEnviarFotos = { readonly fazendaId: string; readonly usuarioId: string };

export type FotosEnviadas = { readonly enviadas: number; readonly restantes: number };

const FALHAS_SEGUIDAS_PARA_PARAR = 3;
const PRIMEIRA_ESPERA_EM_MS = 120_000;
const FATOR_DA_ESPERA = 2;
const MAIOR_ESPERA_EM_MS = 3_600_000;
const ESPERANDO_O_LANCAMENTO: ReadonlyArray<SituacaoNaFila> = ['aguardando_envio', 'recusado', 'rejeitado'];
const SEM_ACESSO: ReadonlyArray<string> = ['nao_autenticado', 'pessoa_desativada', 'segundo_fator_pendente'];
const TENTAR_CADA_VEZ_MENOS: ReadonlyArray<string> = ['foto_de_outra_pessoa', 'evento_nao_encontrado'];

type Tentativa = { readonly vez: number; readonly esperas: number; readonly esperarAte: number };

type Tentativas = Map<string, Tentativa>;

type Rodada = {
  readonly dependencias: DependenciasDeEnviarFotos;
  readonly tentativas: Tentativas;
};

function podeSubir({ caso, item }: FotoNoAparelho): boolean {
  return caso === 'aguardando' && item !== null && !ESPERANDO_O_LANCAMENTO.includes(item.situacao);
}

function porVezDeTentar(tentativas: Tentativas) {
  const vez = ({ foto }: FotoNoAparelho) => tentativas.get(foto.id)?.vez ?? 0;
  const falhou = ({ foto }: FotoNoAparelho) => Number(foto.situacao === 'falhou');
  return (uma: FotoNoAparelho, outra: FotoNoAparelho): number => falhou(uma) - falhou(outra) || vez(uma) - vez(outra);
}

function anotarFalha({ dependencias, tentativas }: Rodada, id: string, codigo: string): void {
  const esperas = (tentativas.get(id)?.esperas ?? 0) + 1;
  const espera = TENTAR_CADA_VEZ_MENOS.includes(codigo)
    ? Math.min(MAIOR_ESPERA_EM_MS, PRIMEIRA_ESPERA_EM_MS * FATOR_DA_ESPERA ** (esperas - 1))
    : 0;
  const ultimaVez = Math.max(0, ...[...tentativas.values()].map(({ vez }) => vez));
  tentativas.set(id, { vez: ultimaVez + 1, esperas, esperarAte: dependencias.relogio.agora() + espera });
}

async function noLancamentoAtual(
  { cofreFotos, ids }: DependenciasDeEnviarFotos,
  { foto, item }: FotoNoAparelho,
): Promise<FotoPendente | null> {
  const guardadas = await cofreFotos.lerDoEvento(foto.fazendaId, foto.eventoId);
  const atual = guardadas.find(({ id, situacao }) => id === foto.id && situacao !== 'enviada');
  if (atual === undefined) return null;
  if (item === null || item.lancamento.id === atual.eventoId) return atual;
  const religada = fotoDoNovoLancamento(atual, item.lancamento.id, ids);
  return (await cofreFotos.trocar(atual.id, religada)) ? religada : null;
}

async function enviarUma(rodada: Rodada, noAparelho: FotoNoAparelho): Promise<Resultado<null, ErroDaFoto> | null> {
  const { cofreFotos, servidor } = rodada.dependencias;
  const foto = await noLancamentoAtual(rodada.dependencias, noAparelho);
  if (foto === null) return null;
  const { id, fazendaId, eventoId, jpegBase64, tiradaEm, latitude, longitude, precisaoM } = foto;
  const envio = { id, fazendaId, eventoId, jpegBase64, tiradaEm, latitude, longitude, precisaoM };
  const resultado = await servidor.guardarFoto(envio);
  if (resultado.ok) {
    rodada.tentativas.delete(id);
    await cofreFotos.marcar(id, 'enviada', null);
  } else if (!SEM_ACESSO.includes(resultado.erro.codigo)) {
    anotarFalha(rodada, id, resultado.erro.codigo);
    await cofreFotos.marcar(id, 'falhou', { codigo: resultado.erro.codigo, campo: null });
  }
  return resultado;
}

function falhaDoEnvio({ codigo }: ErroDaFoto): FalhaDeConexao | null {
  return codigo === 'sem_conexao' || codigo === 'falha_no_servidor' ? { codigo } : null;
}

type AndamentoDoEnvio = {
  readonly enviadas: number;
  readonly seguidas: number;
  readonly falhou: FalhaDeConexao | null;
  readonly parou: boolean;
};

const INICIO_DO_ENVIO: AndamentoDoEnvio = { enviadas: 0, seguidas: 0, falhou: null, parou: false };

function depoisDeUmaFoto(andamento: AndamentoDoEnvio, resultado: Resultado<null, ErroDaFoto> | null): AndamentoDoEnvio {
  if (resultado === null) return andamento;
  if (resultado.ok) return { ...andamento, enviadas: andamento.enviadas + 1, seguidas: 0 };
  if (SEM_ACESSO.includes(resultado.erro.codigo)) return { ...andamento, parou: true };
  const passageira = falhaDoEnvio(resultado.erro);
  if (passageira === null) return { ...andamento, seguidas: 0 };
  const seguidas = andamento.seguidas + 1;
  return {
    enviadas: andamento.enviadas,
    seguidas,
    falhou: andamento.falhou ?? passageira,
    parou: passageira.codigo === 'sem_conexao' || seguidas === FALHAS_SEGUIDAS_PARA_PARAR,
  };
}

async function fotosDaVez(
  { dependencias, tentativas }: Rodada,
  comando: ComandoDeEnviarFotos,
): Promise<{ readonly total: number; readonly daVez: ReadonlyArray<FotoNoAparelho> }> {
  const pendentes = await lerFotosClassificadas(dependencias, comando);
  const agora = dependencias.relogio.agora();
  const daVez = pendentes
    .filter((noAparelho) => podeSubir(noAparelho) && (tentativas.get(noAparelho.foto.id)?.esperarAte ?? 0) <= agora)
    .sort(porVezDeTentar(tentativas));
  return { total: pendentes.length, daVez };
}

async function enviarAsDaVez(
  rodada: Rodada,
  comando: ComandoDeEnviarFotos,
): Promise<Resultado<FotosEnviadas, FalhaDeConexao>> {
  const { total, daVez } = await fotosDaVez(rodada, comando);
  let andamento = INICIO_DO_ENVIO;
  for (const noAparelho of daVez) {
    andamento = depoisDeUmaFoto(andamento, await enviarUma(rodada, noAparelho));
    if (andamento.parou) break;
  }
  const { enviadas, falhou } = andamento;
  return falhou === null ? sucesso({ enviadas, restantes: total - enviadas }) : falha(falhou);
}

export function criarEnviarFotosDoCampo(dependencias: DependenciasDeEnviarFotos) {
  const rodada: Rodada = { dependencias, tentativas: new Map() };
  let ultimoEnvio: Promise<unknown> = Promise.resolve();
  return (comando: ComandoDeEnviarFotos): Promise<Resultado<FotosEnviadas, FalhaDeConexao>> => {
    const envio = ultimoEnvio.then(() => enviarAsDaVez(rodada, comando));
    ultimoEnvio = envio.catch(() => undefined);
    return envio;
  };
}
