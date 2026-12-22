import type { SituacaoNaFila } from '@central/dominio';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ErroNoEnvio, ItemDaFila } from './portas.ts';

export type SituacaoDaFoto = 'aguardando_envio' | 'enviada' | 'falhou';

export type FotoPendente = {
  readonly id: string;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly jpegBase64: string;
  readonly tiradaEm: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly precisaoM: number | null;
  readonly situacao: SituacaoDaFoto;
  readonly erro: ErroNoEnvio | null;
};

export type LocalizacaoDaFoto = Pick<FotoPendente, 'latitude' | 'longitude' | 'precisaoM'>;

export type CofreDeFotos = {
  readonly guardar: (foto: FotoPendente) => Promise<void>;
  readonly lerDoEvento: (fazendaId: string, eventoId: string) => Promise<ReadonlyArray<FotoPendente>>;
  readonly lerPendentes: (fazendaId: string) => Promise<ReadonlyArray<FotoPendente>>;
  readonly marcar: (id: string, situacao: SituacaoDaFoto, erro: ErroNoEnvio | null) => Promise<void>;
  readonly trocar: (idAntigo: string, nova: FotoPendente) => Promise<void>;
  readonly completarLocalizacao: (id: string, localizacao: LocalizacaoDaFoto) => Promise<void>;
  readonly observar: (aoMudar: () => void) => () => void;
};

export type EnvioDeFoto = Pick<
  FotoPendente,
  'id' | 'fazendaId' | 'eventoId' | 'jpegBase64' | 'tiradaEm' | 'latitude' | 'longitude' | 'precisaoM'
>;

export type ErroDaFoto = { readonly codigo: string };

export type ServidorDeFotos = {
  readonly guardarFoto: (foto: EnvioDeFoto) => Promise<Resultado<null, ErroDaFoto>>;
};

export type ComandoDeGuardarFotoNoCampo = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly jpegBase64: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly precisaoM: number | null;
};

export type DependenciasDeGuardarFotoNoCampo = {
  readonly cofre: CofreDeFotos;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

function fotoTirada(
  comando: ComandoDeGuardarFotoNoCampo,
  { relogio, ids }: Pick<DependenciasDeGuardarFotoNoCampo, 'relogio' | 'ids'>,
): FotoPendente {
  const tiradaEm = new Date(relogio.agora()).toISOString();
  return { id: ids.gerar(), ...comando, tiradaEm, situacao: 'aguardando_envio', erro: null };
}

export function criarGuardarFotoNoCampo({ cofre, relogio, ids }: DependenciasDeGuardarFotoNoCampo) {
  return async (comando: ComandoDeGuardarFotoNoCampo): Promise<Resultado<FotoPendente, never>> => {
    const foto = fotoTirada(comando, { relogio, ids });
    await cofre.guardar(foto);
    return sucesso(foto);
  };
}

const ERROS_DEFINITIVOS: ReadonlyArray<string> = ['foto_grande_demais', 'foto_invalida', 'campo_invalido'];

export function fotoComErroDefinitivo({ situacao, erro }: Pick<FotoPendente, 'situacao' | 'erro'>): boolean {
  return situacao === 'falhou' && erro !== null && ERROS_DEFINITIVOS.includes(erro.codigo);
}

export function fotoDoNovoLancamento(foto: FotoPendente, eventoId: string, ids: GeradorDeId): FotoPendente {
  if (foto.situacao !== 'enviada') return { ...foto, eventoId };
  return { ...foto, id: ids.gerar(), eventoId, situacao: 'aguardando_envio', erro: null };
}

export type CasoDaFoto = 'aguardando' | 'arquivo_recusado' | 'de_outra_pessoa' | 'sem_lancamento';

export type FotoNoAparelho = {
  readonly foto: FotoPendente;
  readonly caso: CasoDaFoto;
  readonly item: ItemDaFila | null;
};

export type LeituraDasFotos = { readonly fila: ReadonlyArray<ItemDaFila>; readonly usuarioId: string };

export function classificarFotos(
  pendentes: ReadonlyArray<FotoPendente>,
  { fila, usuarioId }: LeituraDasFotos,
): ReadonlyArray<FotoNoAparelho> {
  return pendentes.map((foto) => {
    const item = fila.find(({ lancamento }) => lancamento.id === foto.eventoId) ?? null;
    if (item === null || item.situacao === 'anulado') return { foto, item, caso: 'sem_lancamento' };
    if (item.autorId !== usuarioId) return { foto, item, caso: 'de_outra_pessoa' };
    return { foto, item, caso: fotoComErroDefinitivo(foto) ? 'arquivo_recusado' : 'aguardando' };
  });
}

const ESPERANDO_O_LANCAMENTO: ReadonlyArray<SituacaoNaFila> = ['aguardando_envio', 'recusado', 'rejeitado'];

function podeSubir({ caso, item }: FotoNoAparelho): boolean {
  return caso === 'aguardando' && item !== null && !ESPERANDO_O_LANCAMENTO.includes(item.situacao);
}

function novasPrimeiro(um: FotoNoAparelho, outro: FotoNoAparelho): number {
  return Number(um.foto.situacao === 'falhou') - Number(outro.foto.situacao === 'falhou');
}

export type DependenciasDeEnviarFotos = {
  readonly cofreFotos: CofreDeFotos;
  readonly cofreCampo: CofreDoCampo;
  readonly servidor: ServidorDeFotos;
};

export type ComandoDeEnviarFotos = { readonly fazendaId: string; readonly usuarioId: string };

export type FotosEnviadas = { readonly enviadas: number; readonly restantes: number };

const FALHAS_SEGUIDAS_PARA_PARAR = 3;

async function enviarUma(
  { cofreFotos, servidor }: Pick<DependenciasDeEnviarFotos, 'cofreFotos' | 'servidor'>,
  { id, fazendaId, eventoId, jpegBase64, tiradaEm, latitude, longitude, precisaoM }: FotoPendente,
): Promise<Resultado<null, ErroDaFoto>> {
  const envio = { id, fazendaId, eventoId, jpegBase64, tiradaEm, latitude, longitude, precisaoM };
  const resultado = await servidor.guardarFoto(envio);
  if (resultado.ok) await cofreFotos.marcar(id, 'enviada', null);
  else await cofreFotos.marcar(id, 'falhou', { codigo: resultado.erro.codigo, campo: null });
  return resultado;
}

function falhaDoEnvio(erro: ErroDaFoto): FalhaDeConexao | null {
  return erro.codigo === 'sem_conexao' || erro.codigo === 'falha_no_servidor' ? { codigo: erro.codigo } : null;
}

type AndamentoDoEnvio = {
  readonly enviadas: number;
  readonly seguidas: number;
  readonly falhou: FalhaDeConexao | null;
  readonly parou: boolean;
};

const INICIO_DO_ENVIO: AndamentoDoEnvio = { enviadas: 0, seguidas: 0, falhou: null, parou: false };

function depoisDeUmaFoto(andamento: AndamentoDoEnvio, resultado: Resultado<null, ErroDaFoto>): AndamentoDoEnvio {
  if (resultado.ok) return { ...andamento, enviadas: andamento.enviadas + 1, seguidas: 0 };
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

export function criarEnviarFotosDoCampo({ cofreFotos, cofreCampo, servidor }: DependenciasDeEnviarFotos) {
  return async ({ fazendaId, usuarioId }: ComandoDeEnviarFotos): Promise<Resultado<FotosEnviadas, FalhaDeConexao>> => {
    const fila = await cofreCampo.lerFila(fazendaId);
    const pendentes = await cofreFotos.lerPendentes(fazendaId);
    const elegiveis = classificarFotos(pendentes, { fila, usuarioId }).filter(podeSubir).sort(novasPrimeiro);
    let andamento = INICIO_DO_ENVIO;
    for (const { foto } of elegiveis) {
      andamento = depoisDeUmaFoto(andamento, await enviarUma({ cofreFotos, servidor }, foto));
      if (andamento.parou) break;
    }
    const { enviadas, falhou } = andamento;
    return falhou === null ? sucesso({ enviadas, restantes: pendentes.length - enviadas }) : falha(falhou);
  };
}

export type ComandoDeLerFotos = { readonly fazendaId: string; readonly usuarioId: string };

export function criarLerFotosDoCampo({ cofreFotos, cofreCampo }: Omit<DependenciasDeEnviarFotos, 'servidor'>) {
  return async ({ fazendaId, usuarioId }: ComandoDeLerFotos): Promise<ReadonlyArray<FotoNoAparelho>> => {
    const pendentes = await cofreFotos.lerPendentes(fazendaId);
    return classificarFotos(pendentes, { fila: await cofreCampo.lerFila(fazendaId), usuarioId });
  };
}

export type ComandoDeTrocarFoto = Pick<
  ComandoDeGuardarFotoNoCampo,
  'jpegBase64' | 'latitude' | 'longitude' | 'precisaoM'
> & { readonly foto: FotoPendente };

export function criarTrocarFotoNoCampo({ cofre, relogio, ids }: DependenciasDeGuardarFotoNoCampo) {
  return async ({
    foto: antiga,
    ...nova
  }: ComandoDeTrocarFoto): Promise<Resultado<FotoPendente, { readonly codigo: 'foto_sem_defeito' }>> => {
    if (!fotoComErroDefinitivo(antiga)) return falha({ codigo: 'foto_sem_defeito' });
    const { fazendaId, eventoId } = antiga;
    const foto = fotoTirada({ fazendaId, eventoId, ...nova }, { relogio, ids });
    await cofre.trocar(antiga.id, foto);
    return sucesso(foto);
  };
}
