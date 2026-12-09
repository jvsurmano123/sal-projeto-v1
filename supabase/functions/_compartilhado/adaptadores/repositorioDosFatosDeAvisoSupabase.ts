import type { FatoDeAvisoGravado, RepositorioDosFatosDeAviso } from '@central/aplicacao';
import { falha } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

function fatoParaOBanco(fato: FatoDeAvisoGravado) {
  return {
    fazenda_id: fato.fazendaId,
    tipo: fato.tipo,
    ocorrencia: fato.ocorrencia,
    origem_id: fato.origemId,
    papeis_destinatarios: [...fato.papeisDestinatarios],
    perfis_destinatarios: [...fato.perfisDestinatarios],
    gravidade: fato.gravidade,
    titulo: fato.titulo,
    texto: fato.texto,
  };
}

export function criarRepositorioDosFatosDeAvisoSupabase(cliente: ClienteDoServidor): RepositorioDosFatosDeAviso {
  return {
    registrar: async (fatos) => {
      const { data, error, status } = await cliente
        .from('fato_de_aviso')
        .upsert(fatos.map(fatoParaOBanco), {
          onConflict: 'tipo,ocorrencia',
          ignoreDuplicates: true,
        })
        .select('id');
      return error === null ? { ok: true, valor: data.length } : falha(falhaDoSupabase(status));
    },
  };
}
