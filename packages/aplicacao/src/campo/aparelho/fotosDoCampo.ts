import { falha, sucesso, type EventoDoPacote, type Resultado } from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type { ErroNoEnvio, FotoPendente as FotoTirada, SituacaoDaFoto } from './fotoPendente.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type { SituacaoDaFoto } from './fotoPendente.ts';

export type FotoPendente = FotoTirada & { readonly idsAnteriores?: ReadonlyArray<string> };

export type LocalizacaoDaFoto = Pick<FotoPendente, 'latitude' | 'longitude' | 'precisaoM'>;

export type CofreDeFotos = {
  readonly guardar: (foto: FotoPendente) => Promise<void>;
  readonly lerDoEvento: (fazendaId: string, eventoId: string) => Promise<ReadonlyArray<FotoPendente>>;
  readonly lerPendentes: (fazendaId: string) => Promise<ReadonlyArray<FotoPendente>>;
  readonly marcar: (id: string, situacao: SituacaoDaFoto, erro: ErroNoEnvio | null) => Promise<void>;
  readonly descartar: (id: string) => Promise<void>;
  readonly trocar: (idAntigo: string, nova: FotoPendente) => Promise<boolean>;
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
  const idsAnteriores = [...(foto.idsAnteriores ?? []), foto.id];
  return { ...foto, id: ids.gerar(), eventoId, situacao: 'aguardando_envio', erro: null, idsAnteriores };
}

export type CasoDaFoto = 'aguardando' | 'arquivo_recusado' | 'de_outra_pessoa' | 'sem_lancamento';

export type FotoNoAparelho = {
  readonly foto: FotoPendente;
  readonly caso: CasoDaFoto;
  readonly item: ItemDaFila | null;
};

export type LeituraDasFotos = {
  readonly fila: ReadonlyArray<ItemDaFila>;
  readonly usuarioId: string;
  readonly eventos: ReadonlyArray<Pick<EventoDoPacote, 'id' | 'autorId'>>;
};

function itemDaFoto(fila: ReadonlyArray<ItemDaFila>, { eventoId }: FotoPendente): ItemDaFila | null {
  const doLancamento = fila.find(({ lancamento }) => lancamento.id === eventoId);
  return doLancamento ?? fila.find(({ lancamento }) => lancamento.corrigeEventoId === eventoId) ?? null;
}

function esperaOutraPessoa(
  { erro }: FotoPendente,
  { autorId, lancamento }: ItemDaFila,
  { usuarioId, eventos }: LeituraDasFotos,
): boolean {
  if (autorId === usuarioId) return false;
  const gravadoNaSessao = eventos.some((evento) => evento.id === lancamento.id && evento.autorId === usuarioId);
  return !gravadoNaSessao || erro?.codigo === 'foto_de_outra_pessoa';
}

export function classificarFotos(
  pendentes: ReadonlyArray<FotoPendente>,
  leitura: LeituraDasFotos,
): ReadonlyArray<FotoNoAparelho> {
  return pendentes.map((foto) => {
    const item = itemDaFoto(leitura.fila, foto);
    if (item === null || item.situacao === 'anulado') return { foto, item, caso: 'sem_lancamento' };
    if (esperaOutraPessoa(foto, item, leitura)) return { foto, item, caso: 'de_outra_pessoa' };
    return { foto, item, caso: fotoComErroDefinitivo(foto) ? 'arquivo_recusado' : 'aguardando' };
  });
}

export type DependenciasDeLerFotos = { readonly cofreFotos: CofreDeFotos; readonly cofreCampo: CofreDoCampo };

export type ComandoDeLerFotos = { readonly fazendaId: string; readonly usuarioId: string };

export async function lerFotosClassificadas(
  { cofreFotos, cofreCampo }: DependenciasDeLerFotos,
  { fazendaId, usuarioId }: ComandoDeLerFotos,
): Promise<ReadonlyArray<FotoNoAparelho>> {
  const pendentes = await cofreFotos.lerPendentes(fazendaId);
  const fila = await cofreCampo.lerFila(fazendaId);
  const eventos = (await cofreCampo.lerPacote(fazendaId))?.eventos ?? [];
  return classificarFotos(pendentes, { fila, usuarioId, eventos });
}

export function criarLerFotosDoCampo(dependencias: DependenciasDeLerFotos) {
  return (comando: ComandoDeLerFotos) => lerFotosClassificadas(dependencias, comando);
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
    return (await cofre.trocar(antiga.id, foto)) ? sucesso(foto) : falha({ codigo: 'foto_sem_defeito' });
  };
}
