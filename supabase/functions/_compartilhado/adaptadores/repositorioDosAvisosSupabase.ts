import type { AvisoPendente, RepositorioDosAvisos } from '@central/aplicacao';
import {
  CANAIS_DO_AVISO,
  ehTipoDePessoaDoAviso,
  ErroInterno,
  TIPOS_DE_AVISO,
  type CanalDoAviso,
  type TipoDeAviso,
  type TipoDePessoaDoAviso,
} from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { relogioDoServidor } from './relogio.ts';

const COLUNAS_DO_RESUMO =
  'id, usuario_id, fazenda_id, origem, origem_id, ocorrencia, assunto, titulo, texto, usuario:usuario_id!inner(email, tipo, preferencia:preferencia_do_usuario(canais)), entrega:entrega_do_aviso(canal, situacao)';

const esquemaDeCanais = z.record(z.enum(TIPOS_DE_AVISO), z.array(z.enum(CANAIS_DO_AVISO)));

const dadosDaPessoa = z.object({ email: z.string().nullable(), tipo: z.unknown(), preferencia: z.unknown() });

const pessoa = z.union([dadosDaPessoa, z.array(dadosDaPessoa), z.null()]);

const linhaDoAviso = z.object({
  id: z.string(),
  usuario_id: z.string(),
  fazenda_id: z.string().nullable(),
  origem: z.string(),
  origem_id: z.string().nullable(),
  ocorrencia: z.string(),
  assunto: z.string().nullable(),
  titulo: z.string(),
  texto: z.string(),
  usuario: pessoa,
  entrega: z.array(z.object({ canal: z.string(), situacao: z.string() })).nullable(),
});

const avisoPendente = z.object({
  id: z.string(),
  usuario_id: z.string(),
  origem: z.string(),
  origem_id: z.string().nullable(),
  ocorrencia: z.string(),
  assunto: z.string().nullable(),
  titulo: z.string(),
  texto: z.string(),
  email: z.string().nullable(),
  fazenda_id: z.string().nullable().optional(),
  tipo_da_pessoa: z.unknown(),
  reserva_por_email: z.boolean().optional(),
  canais: z.unknown(),
  entregues: z.array(z.string()),
});

type LinhaDoAviso = z.infer<typeof linhaDoAviso>;
type LinhaDoPendente = z.infer<typeof avisoPendente>;

function ehTipo(valor: string): valor is TipoDeAviso {
  return TIPOS_DE_AVISO.some((tipo) => tipo === valor);
}

function ehCanal(valor: string): valor is CanalDoAviso {
  return CANAIS_DO_AVISO.some((canal) => canal === valor);
}

function canaisDe(valor: unknown) {
  const canais = esquemaDeCanais.safeParse(valor ?? {});
  return canais.success ? canais.data : {};
}

type DadosDaPessoa = z.infer<typeof dadosDaPessoa>;

function primeiroPessoa(valor: z.infer<typeof pessoa>): DadosDaPessoa | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) return valor;
  const lista: ReadonlyArray<DadosDaPessoa> = valor;
  return lista[0] ?? null;
}

function tipoDaPessoaDe(valor: unknown): TipoDePessoaDoAviso | null {
  return ehTipoDePessoaDoAviso(valor) ? valor : null;
}

function tipoDe(origem: string): TipoDeAviso {
  if (!ehTipo(origem)) throw new ErroInterno(`origem de aviso desconhecida: ${origem}`);
  return origem;
}

function canaisDaPessoa(valor: unknown) {
  const pessoa = z.object({ preferencia: z.unknown() }).safeParse(valor);
  const pref = z.object({ canais: z.unknown() }).safeParse(pessoa.success ? pessoa.data.preferencia : undefined);
  return canaisDe(pref.success ? pref.data.canais : undefined);
}

function avisoDaLinha(linha: LinhaDoAviso): AvisoPendente {
  const usuario = primeiroPessoa(linha.usuario);
  return {
    id: linha.id,
    usuarioId: linha.usuario_id,
    tipo: tipoDe(linha.origem),
    assunto: linha.assunto ?? '',
    ocorrencia: linha.ocorrencia,
    titulo: linha.titulo,
    texto: linha.texto,
    canais: canaisDaPessoa(usuario),
    email: usuario?.email ?? null,
    fazendaId: linha.fazenda_id,
    tipoDaPessoa: tipoDaPessoaDe(usuario?.tipo),
    reservaPorEmail: false,
    entregues: (linha.entrega ?? []).map(({ canal }) => canal).filter(ehCanal),
  };
}

function avisoDoPendente(linha: LinhaDoPendente): AvisoPendente {
  return {
    id: linha.id,
    usuarioId: linha.usuario_id,
    tipo: tipoDe(linha.origem),
    assunto: linha.assunto ?? '',
    ocorrencia: linha.ocorrencia,
    titulo: linha.titulo,
    texto: linha.texto,
    canais: canaisDe(linha.canais),
    email: linha.email,
    fazendaId: linha.fazenda_id ?? null,
    tipoDaPessoa: tipoDaPessoaDe(linha.tipo_da_pessoa),
    reservaPorEmail: linha.reserva_por_email === true,
    entregues: linha.entregues.filter(ehCanal),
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

async function lerPendentes(cliente: ClienteDoServidor, limite: number) {
  const resposta = await cliente.rpc('avisos_pendentes', { p_limite: limite });
  if (resposta.error !== null) return { ok: false as const, erro: falhaDoSupabase(resposta.status) };
  const linhas: unknown[] = Array.isArray(resposta.data) ? resposta.data : [];
  const valor: AvisoPendente[] = linhas.map((linha) => avisoDoPendente(avisoPendente.parse(linha)));
  return { ok: true as const, valor };
}

function consultaDoResumo(cliente: ClienteDoServidor) {
  return cliente
    .from('aviso_do_usuario')
    .select(COLUNAS_DO_RESUMO)
    .eq('usuario.tipo', 'maxima')
    .eq('usuario.ativo', true)
    .gte('criado_em', new Date(Number(relogioDoServidor.agora()) - 24 * 60 * 60 * 1000).toISOString())
    .order('criado_em', { ascending: true });
}

export function criarRepositorioDosAvisosSupabase(cliente: ClienteDoServidor): RepositorioDosAvisos {
  return {
    lerPendentes: (limite) => lerPendentes(cliente, limite),
    lerParaResumo: () => lerLinhas(consultaDoResumo(cliente)),
    emailLigado: async () => {
      const resposta = await cliente.from('servico_externo').select('ligado').eq('servico', 'email').maybeSingle();
      if (resposta.error !== null) return { ok: false, erro: falhaDoSupabase(resposta.status) };
      const lido = z.object({ ligado: z.boolean() }).safeParse(resposta.data);
      return { ok: true, valor: lido.success && lido.data.ligado };
    },
    marcarEntrega: async (avisoId, canal, situacao) => {
      const resposta = await cliente.rpc('marcar_entrega_do_aviso', {
        p_aviso_id: avisoId,
        p_canal: canal,
        p_situacao: situacao,
      });
      return resposta.error === null
        ? { ok: true, valor: null }
        : { ok: false, erro: falhaDoSupabase(resposta.status) };
    },
    marcarPushSemInscricao: async (avisoId) => {
      const resposta = await cliente.rpc('marcar_push_sem_inscricao', { p_aviso_id: avisoId });
      return resposta.error === null
        ? { ok: true, valor: null }
        : { ok: false, erro: falhaDoSupabase(resposta.status) };
    },
  };
}
