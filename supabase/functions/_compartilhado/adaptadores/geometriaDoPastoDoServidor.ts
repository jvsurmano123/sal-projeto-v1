import type { GuardarGeometriaDoPasto } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';

export type ErroDaGeometria = { readonly codigo: 'sem_permissao' } | { readonly codigo: 'falha_no_servidor' };

export type ServidorDaGeometria = {
  readonly guardar: (
    pedido: GuardarGeometriaDoPasto & { readonly autorId: string },
  ) => Promise<Resultado<null, ErroDaGeometria>>;
};

function guardar(ambiente: AmbienteDoServidor) {
  return async (
    pedido: GuardarGeometriaDoPasto & { readonly autorId: string },
  ): Promise<Resultado<null, ErroDaGeometria>> => {
    const resposta = await fetch(`${ambiente.urlDoSupabase}/rest/v1/rpc/guardar_geometria_do_pasto`, {
      method: 'POST',
      headers: {
        apikey: ambiente.chaveDeServico,
        authorization: `Bearer ${ambiente.chaveDeServico}`,
        'content-type': 'application/json',
        'accept-profile': 'central',
        'content-profile': 'central',
      },
      body: JSON.stringify({
        p_fazenda_id: pedido.fazendaId,
        p_pasto_id: pedido.pastoId,
        p_geometria: pedido.geometria,
        p_autor_id: pedido.autorId,
      }),
    });
    if (resposta.status === 403) return falha({ codigo: 'sem_permissao' });
    return resposta.ok ? sucesso(null) : falha({ codigo: 'falha_no_servidor' });
  };
}

export function comporGeometriaDoPasto(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDaGeometria {
  return { guardar: guardar(ambiente) };
}
