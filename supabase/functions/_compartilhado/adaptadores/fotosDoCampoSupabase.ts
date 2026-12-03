import type { FotoParaGravar, RepositorioDasFotos } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export const BUCKET_DAS_FOTOS = 'campo-fotos';

const TIPO_DO_JPEG = 'image/jpeg';
const JA_EXISTE = '409';
const LINHA_JA_EXISTE = '23505';

function jaExiste(erro: object): boolean {
  return String(Reflect.get(erro, 'statusCode')) === JA_EXISTE || String(Reflect.get(erro, 'status')) === JA_EXISTE;
}

function lerAutorDoEvento(cliente: ClienteDoServidor): RepositorioDasFotos['lerAutorDoEvento'] {
  return async (fazendaId, eventoId) => {
    const { data, error, status } = await cliente
      .from('evento')
      .select('autor_id')
      .eq('fazenda_id', fazendaId)
      .eq('id', eventoId)
      .maybeSingle();
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(data?.autor_id ?? null);
  };
}

function existeFoto(cliente: ClienteDoServidor): RepositorioDasFotos['existeFoto'] {
  return async (id) => {
    const { data, error, status } = await cliente.from('evento_foto').select('id').eq('id', id).maybeSingle();
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(data !== null);
  };
}

function linhaDaFoto(foto: FotoParaGravar) {
  return {
    id: foto.id,
    fazenda_id: foto.fazendaId,
    evento_id: foto.eventoId,
    caminho: foto.caminho,
    bytes: foto.jpeg.length,
    tirada_em: foto.tiradaEm,
    latitude: foto.latitude,
    longitude: foto.longitude,
    precisao_m: foto.precisaoM,
    enviada_por: foto.enviadaPor,
  };
}

function gravar(cliente: ClienteDoServidor): RepositorioDasFotos['gravar'] {
  return async (foto) => {
    const enviado = await cliente.storage
      .from(BUCKET_DAS_FOTOS)
      .upload(foto.caminho, foto.jpeg, { contentType: TIPO_DO_JPEG, upsert: false });
    if (enviado.error !== null && !jaExiste(enviado.error)) return falha({ codigo: 'falha_no_servidor' });
    const { error, status } = await cliente.from('evento_foto').insert(linhaDaFoto(foto));
    if (error === null || error.code === LINHA_JA_EXISTE) return sucesso(null);
    return falha(falhaDoSupabase(status));
  };
}

export function criarFotosDoCampoSupabase(cliente: ClienteDoServidor): RepositorioDasFotos {
  return { lerAutorDoEvento: lerAutorDoEvento(cliente), existeFoto: existeFoto(cliente), gravar: gravar(cliente) };
}
