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

export type CofreDeFotos = {
  readonly guardar: (foto: FotoPendente) => Promise<void>;
  readonly lerDoEvento: (fazendaId: string, eventoId: string) => Promise<ReadonlyArray<FotoPendente>>;
  readonly lerPendentes: (fazendaId: string) => Promise<ReadonlyArray<FotoPendente>>;
  readonly marcar: (id: string, situacao: SituacaoDaFoto, erro: ErroNoEnvio | null) => Promise<void>;
  readonly observar: (aoMudar: () => void) => () => void;
};

export type EnvioDeFoto = Pick<
  FotoPendente,
  'id' | 'fazendaId' | 'eventoId' | 'jpegBase64' | 'tiradaEm' | 'latitude' | 'longitude' | 'precisaoM'
>;

export type ServidorDeFotos = {
  readonly guardarFoto: (foto: EnvioDeFoto) => Promise<Resultado<null, FalhaDeConexao>>;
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

export function criarGuardarFotoNoCampo({ cofre, relogio, ids }: DependenciasDeGuardarFotoNoCampo) {
  return async (comando: ComandoDeGuardarFotoNoCampo): Promise<Resultado<FotoPendente, never>> => {
    const foto: FotoPendente = {
      id: ids.gerar(),
      ...comando,
      tiradaEm: new Date(relogio.agora()).toISOString(),
      situacao: 'aguardando_envio',
      erro: null,
    };
    await cofre.guardar(foto);
    return sucesso(foto);
  };
}

const FORA_DA_FOTO: ReadonlyArray<SituacaoNaFila> = ['recusado', 'rejeitado', 'anulado', 'aguardando_revisao'];

function eventoAceito(eventoId: string, fila: ReadonlyArray<ItemDaFila>): boolean {
  const item = fila.find(({ lancamento }) => lancamento.id === eventoId);
  if (item === undefined) return false;
  return item.situacao !== 'aguardando_envio' && !FORA_DA_FOTO.includes(item.situacao);
}

export type DependenciasDeEnviarFotos = {
  readonly cofreFotos: CofreDeFotos;
  readonly cofreCampo: CofreDoCampo;
  readonly servidor: ServidorDeFotos;
};

export type ComandoDeEnviarFotos = { readonly fazendaId: string };

export type FotosEnviadas = { readonly enviadas: number; readonly restantes: number };

type DependenciasDeUmaFoto = Pick<DependenciasDeEnviarFotos, 'cofreFotos' | 'servidor'>;

async function enviarUma(
  { cofreFotos, servidor }: DependenciasDeUmaFoto,
  foto: FotoPendente,
): Promise<Resultado<boolean, FalhaDeConexao>> {
  const resultado = await servidor.guardarFoto(foto);
  if (resultado.ok) {
    await cofreFotos.marcar(foto.id, 'enviada', null);
    return sucesso(true);
  }
  await cofreFotos.marcar(foto.id, 'falhou', { codigo: resultado.erro.codigo, campo: null });
  return falha(resultado.erro);
}

export function criarEnviarFotosDoCampo({ cofreFotos, cofreCampo, servidor }: DependenciasDeEnviarFotos) {
  return async ({ fazendaId }: ComandoDeEnviarFotos): Promise<Resultado<FotosEnviadas, FalhaDeConexao>> => {
    const fila = await cofreCampo.lerFila(fazendaId);
    const pendentes = await cofreFotos.lerPendentes(fazendaId);
    const elegiveis = pendentes.filter(({ eventoId }) => eventoAceito(eventoId, fila));
    let enviadas = 0;
    for (const foto of elegiveis) {
      const resultado = await enviarUma({ cofreFotos, servidor }, foto);
      if (!resultado.ok) return resultado;
      enviadas += 1;
    }
    return sucesso({ enviadas, restantes: pendentes.length - enviadas });
  };
}
