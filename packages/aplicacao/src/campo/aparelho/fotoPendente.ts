export type ErroNoEnvio = { readonly codigo: string; readonly campo: string | null };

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
