import type { AvisoPendente, RepositorioDosAvisos } from '@central/aplicacao';
import { CANAIS_DO_AVISO, ErroInterno, TIPOS_DE_AVISO, type CanalDoAviso, type TipoDeAviso } from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { relogioDoServidor } from './relogio.ts';

const COLUNAS =
  'id, usuario_id, origem, origem_id, ocorrencia, assunto, titulo, texto, usuario:usuario_id(email, preferencia:preferencia_do_usuario(canais)), entrega:entrega_do_aviso(canal, situacao)';

const esquemaDeCanais = z.record(z.enum(TIPOS_DE_AVISO), z.array(z.enum(CANAIS_DO_AVISO)));

const preferencia = z.union([z.object({ canais: z.unknown() }), z.array(z.object({ canais: z.unknown() })), z.null()]);

const pessoa = z.union([
  z.object({ email: z.string().nullable(), preferencia }),
  z.array(z.object({ email: z.string().nullable(), preferencia })),
  z.null(),
]);

const linhaDoAviso = z.object({
  id: z.string(),
  usuario_id: z.string(),
  origem: z.string(),
  origem_id: z.string().nullable(),
  ocorrencia: z.string(),
  assunto: z.string().nullable(),
  titulo: z.string(),
  texto: z.string(),
  usuario: pessoa,
  entrega: z.array(z.object({ canal: z.string(), situacao: z.string() })).nullable(),
});

type LinhaDoAviso = z.infer<typeof linhaDoAviso>;

function ehTipo(valor: string): valor is TipoDeAviso {
  return TIPOS_DE_AVISO.some((tipo) => tipo === valor);
}

function ehCanal(valor: string): valor is CanalDoAviso {
  return CANAIS_DO_AVISO.some((canal) => canal === valor);
}

type PessoaDaLinha = {
  readonly email: string | null;
  readonly preferencia: PreferenciaDaLinha | ReadonlyArray<PreferenciaDaLinha> | null;
};
type PreferenciaDaLinha = { readonly canais: unknown };

function primeiraPessoa(valor: PessoaDaLinha | ReadonlyArray<PessoaDaLinha> | null): PessoaDaLinha | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<PessoaDaLinha> = valor;
  return lista[0] ?? null;
}

function primeiraPreferencia(
  valor: PreferenciaDaLinha | ReadonlyArray<PreferenciaDaLinha> | null,
): PreferenciaDaLinha | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<PreferenciaDaLinha> = valor;
  return lista[0] ?? null;
}

function canaisDe(linha: LinhaDoAviso) {
  const usuario = primeiraPessoa(linha.usuario);
  const pref = usuario === null ? null : primeiraPreferencia(usuario.preferencia);
  const canais = esquemaDeCanais.safeParse(pref?.canais ?? {});
  return canais.success ? canais.data : {};
}

function avisoDaLinha(linha: LinhaDoAviso): AvisoPendente {
  if (!ehTipo(linha.origem)) throw new ErroInterno(`origem de aviso desconhecida: ${linha.origem}`);
  return {
    id: linha.id,
    usuarioId: linha.usuario_id,
    tipo: linha.origem,
    assunto: linha.assunto ?? '',
    ocorrencia: linha.ocorrencia,
    titulo: linha.titulo,
    texto: linha.texto,
    canais: canaisDe(linha),
    email: primeiraPessoa(linha.usuario)?.email ?? null,
    entregues: (linha.entrega ?? []).map(({ canal }) => canal).filter(ehCanal),
  };
}

async function lerLinhas(
  consulta: PromiseLike<{ readonly data: unknown; readonly error: unknown; readonly status: number }>,
) {
  const resposta = await consulta;
  if (resposta.error !== null) return { ok: false as const, erro: falhaDoSupabase(resposta.status) };
  const linhas: unknown[] = Array.isArray(resposta.data) ? resposta.data : [];
  const valor: AvisoPendente[] = linhas.map((linha) => avisoDaLinha(linhaDoAviso.parse(linha)));
  return { ok: true as const, valor };
}

function desdeAsUltimasVinteEQuatroHoras(): string {
  return new Date(Date.parse(relogioDoServidor.agora()) - 24 * 60 * 60 * 1000).toISOString();
}

function consultaDosPendentes(cliente: ClienteDoServidor, limite: number) {
  return cliente.from('aviso_do_usuario').select(COLUNAS).order('criado_em', { ascending: true }).limit(limite);
}

function consultaDoResumo(cliente: ClienteDoServidor) {
  return cliente
    .from('aviso_do_usuario')
    .select(COLUNAS)
    .eq('usuario.tipo', 'maxima')
    .gte('criado_em', desdeAsUltimasVinteEQuatroHoras())
    .order('criado_em', { ascending: true });
}

export function criarRepositorioDosAvisosSupabase(cliente: ClienteDoServidor): RepositorioDosAvisos {
  return {
    lerPendentes: (limite) => lerLinhas(consultaDosPendentes(cliente, limite)),
    lerParaResumo: () => lerLinhas(consultaDoResumo(cliente)),
    emailLigado: async () => {
      const resposta = await cliente.from('servico_externo').select('ligado').eq('servico', 'email').maybeSingle();
      if (resposta.error !== null) return { ok: false, erro: falhaDoSupabase(resposta.status) };
      const lido = z.object({ ligado: z.boolean() }).safeParse(resposta.data);
      return { ok: true, valor: lido.success && lido.data.ligado };
    },
    marcarEntrega: async (avisoId, canal, situacao) => {
      const resposta = await cliente.from('entrega_do_aviso').upsert(
        {
          aviso_id: avisoId,
          canal,
          situacao,
          tentativas: 1,
          enviado_em: situacao === 'entregue' ? relogioDoServidor.agora() : null,
          erro: situacao === 'falhou' ? 'falha_no_canal' : null,
        },
        { onConflict: 'aviso_id,canal' },
      );
      return resposta.error === null
        ? { ok: true, valor: null }
        : { ok: false, erro: falhaDoSupabase(resposta.status) };
    },
  };
}
