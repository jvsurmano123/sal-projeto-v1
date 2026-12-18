import { z } from 'zod';

const esquemaDoAppNoAuth = z
  .looseObject({ id: z.uuid(), name: z.string().min(1), uri: z.string().nullish() })
  .transform((app) => ({
    id: app.id,
    nome: app.name,
    site: app.uri === undefined || app.uri === null || app.uri === '' ? null : app.uri,
  }));

export const esquemaDoPedidoDeConexaoNoAuth = z.union([
  z
    .looseObject({ authorization_id: z.string().min(1), redirect_uri: z.url(), client: esquemaDoAppNoAuth })
    .transform((pedido) => ({ tipo: 'perguntar' as const, app: pedido.client, retorno: pedido.redirect_uri })),
  z
    .looseObject({ redirect_url: z.url() })
    .transform((pedido) => ({ tipo: 'ja_aprovado' as const, destino: pedido.redirect_url })),
]);

export type PedidoDeConexaoNoAuth = z.output<typeof esquemaDoPedidoDeConexaoNoAuth>;

export const esquemaDoDestinoNoAuth = z
  .looseObject({ redirect_url: z.url() })
  .transform((decisao) => decisao.redirect_url);

export const esquemaDosAppsConectadosNoAuth = z.array(
  z
    .looseObject({ client: esquemaDoAppNoAuth, granted_at: z.string().min(1) })
    .transform((concessao) => ({ app: concessao.client, conectadoEm: concessao.granted_at })),
);
