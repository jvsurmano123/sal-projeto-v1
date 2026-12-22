import { falha, sucesso, type Resultado } from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type { ErroNoEnvio, FotoPendente, SituacaoDaFoto } from './fotoPendente.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type { FotoPendente, SituacaoDaFoto } from './fotoPendente.ts';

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
  return { ...foto, id: ids.gerar(), eventoId, situacao: 'aguardando_envio', erro: null };
}

export type CasoDaFoto = 'aguardando' | 'arquivo_recusado' | 'de_outra_pessoa' | 'sem_lancamento';

export type FotoNoAparelho = {
  readonly foto: FotoPendente;
  readonly caso: CasoDaFoto;
  readonly item: ItemDaFila | null;
};

export type LeituraDasFotos = { readonly fila: ReadonlyArray<ItemDaFila>; readonly usuarioId: string };

function itemDaFoto(fila: ReadonlyArray<ItemDaFila>, { eventoId }: FotoPendente): ItemDaFila | null {
  const doLancamento = fila.find(({ lancamento }) => lancamento.id === eventoId);
  return doLancamento ?? fila.find(({ lancamento }) => lancamento.corrigeEventoId === eventoId) ?? null;
}

export function classificarFotos(
  pendentes: ReadonlyArray<FotoPendente>,
  { fila, usuarioId }: LeituraDasFotos,
): ReadonlyArray<FotoNoAparelho> {
  return pendentes.map((foto) => {
    const item = itemDaFoto(fila, foto);
    if (item === null || item.situacao === 'anulado') return { foto, item, caso: 'sem_lancamento' };
    if (item.autorId !== usuarioId) return { foto, item, caso: 'de_outra_pessoa' };
    return { foto, item, caso: fotoComErroDefinitivo(foto) ? 'arquivo_recusado' : 'aguardando' };
  });
}

export type DependenciasDeLerFotos = { readonly cofreFotos: CofreDeFotos; readonly cofreCampo: CofreDoCampo };

export type ComandoDeLerFotos = { readonly fazendaId: string; readonly usuarioId: string };

export function criarLerFotosDoCampo({ cofreFotos, cofreCampo }: DependenciasDeLerFotos) {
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
