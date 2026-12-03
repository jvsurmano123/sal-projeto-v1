import { falha, sucesso, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Leitura } from '../../compartilhado/portas.ts';

export const MAXIMO_DE_BYTES_DA_FOTO = 2_097_152;

export type FotoDoCampo = {
  readonly id: string;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly tiradaEm: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly precisaoM: number | null;
  readonly jpeg: Uint8Array;
};

export type FotoParaGravar = FotoDoCampo & {
  readonly caminho: string;
  readonly enviadaPor: string;
};

export type RepositorioDasFotos = {
  readonly lerAutorDoEvento: (fazendaId: string, eventoId: string) => Leitura<string | null>;
  readonly existeFoto: (id: string) => Leitura<boolean>;
  readonly gravar: (foto: FotoParaGravar) => Promise<Resultado<null, FalhaDeConexao>>;
};

export type ComandoDeGuardarFoto = { readonly usuario: UsuarioParaAutorizar; readonly foto: FotoDoCampo };

export type FotoGuardada = { readonly caminho: string; readonly repeticao: 'primeira_vez' | 'ja_guardada' };

export type ErroDeGuardarFoto =
  | FalhaDeConexao
  | { readonly codigo: 'evento_nao_encontrado' | 'foto_de_outra_pessoa' | 'foto_invalida' | 'foto_grande_demais' };

const MARCADOR_DO_JPEG = 0xff;
const INICIO_DA_IMAGEM = 0xd8;
const INICIO_DO_JPEG: ReadonlyArray<number> = [MARCADOR_DO_JPEG, INICIO_DA_IMAGEM, MARCADOR_DO_JPEG];

function ehJpeg(bytes: Uint8Array): boolean {
  return bytes.length > INICIO_DO_JPEG.length && INICIO_DO_JPEG.every((byte, posicao) => bytes[posicao] === byte);
}

function erroDoArquivo(jpeg: Uint8Array): ErroDeGuardarFoto | null {
  if (jpeg.length > MAXIMO_DE_BYTES_DA_FOTO) return { codigo: 'foto_grande_demais' };
  return ehJpeg(jpeg) ? null : { codigo: 'foto_invalida' };
}

export function caminhoDaFoto({ fazendaId, eventoId, id }: Pick<FotoDoCampo, 'fazendaId' | 'eventoId' | 'id'>) {
  return `${fazendaId}/${eventoId}/${id}.jpg`;
}

export function criarGuardarFoto({ fotos }: { readonly fotos: RepositorioDasFotos }) {
  return async ({ usuario, foto }: ComandoDeGuardarFoto): Promise<Resultado<FotoGuardada, ErroDeGuardarFoto>> => {
    const caminho = caminhoDaFoto(foto);
    const erro = erroDoArquivo(foto.jpeg);
    if (erro !== null) return falha(erro);
    const autor = await fotos.lerAutorDoEvento(foto.fazendaId, foto.eventoId);
    if (!autor.ok) return autor;
    if (autor.valor === null) return falha({ codigo: 'evento_nao_encontrado' });
    if (autor.valor !== usuario.id) return falha({ codigo: 'foto_de_outra_pessoa' });
    const existe = await fotos.existeFoto(foto.id);
    if (!existe.ok) return existe;
    if (existe.valor) return sucesso({ caminho, repeticao: 'ja_guardada' });
    const gravado = await fotos.gravar({ ...foto, caminho, enviadaPor: usuario.id });
    return gravado.ok ? sucesso({ caminho, repeticao: 'primeira_vez' }) : gravado;
  };
}
