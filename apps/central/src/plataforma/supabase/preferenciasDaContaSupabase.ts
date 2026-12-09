import type { FalhaDasPreferencias, PreferenciasDaConta } from '@central/aplicacao';
import { esquemaDaLinhaDaPreferencia, type Json } from '@central/contratos';
import {
  ehServicoExterno,
  falha,
  PREFERENCIAS_SEM_ESCOLHA,
  sucesso,
  type CanaisPorTipoDeAviso,
  type PreferenciasDoUsuario,
  type Resultado,
  type ServicoExterno,
} from '@central/dominio';
import type { EstadoDosServicos } from '@central/aplicacao';
import { z } from 'zod';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const VERSAO_MUDOU = '40001';

function canaisComoJson(canais: CanaisPorTipoDeAviso): Json {
  return Object.fromEntries(Object.entries(canais).map(([tipo, lista]) => [tipo, [...lista]]));
}

async function lerPreferencias(
  cliente: ClienteSupabase,
): Promise<Resultado<PreferenciasDoUsuario, FalhaDasPreferencias>> {
  const sessao = await cliente.auth.getSession();
  const eu = sessao.data.session?.user.id;
  if (eu === undefined) return falha({ codigo: 'sem_sessao' });
  const lida = await cliente
    .from('preferencia_do_usuario')
    .select('versao, tema, fotos_so_no_wifi, canais')
    .eq('usuario_id', eu)
    .maybeSingle();
  if (lida.error !== null) return falha(falhaDaConsulta(lida.status));
  if (lida.data === null) return sucesso(PREFERENCIAS_SEM_ESCOLHA);
  const linha = esquemaDaLinhaDaPreferencia.safeParse(lida.data);
  return linha.success ? sucesso(linha.data) : falha({ codigo: 'falha_no_servidor' });
}

async function salvarPreferencias(
  cliente: ClienteSupabase,
  preferencias: PreferenciasDoUsuario,
): Promise<Resultado<number, FalhaDasPreferencias>> {
  const { data, error, status } = await cliente.rpc('salvar_minhas_preferencias', {
    p_versao_esperada: preferencias.versao,
    p_tema: preferencias.tema,
    p_fotos_so_no_wifi: preferencias.fotosSoNoWifi,
    p_canais: canaisComoJson(preferencias.canais),
  });
  if (error === null) return sucesso(data);
  return error.code === VERSAO_MUDOU ? falha({ codigo: 'registro_desatualizado' }) : falha(falhaDaConsulta(status));
}

const linhaDoServico = z.object({ servico: z.string(), ligado: z.boolean() });

async function lerServicos(cliente: ClienteSupabase): Promise<Resultado<EstadoDosServicos, FalhaDasPreferencias>> {
  const resposta = await cliente.from('estado_dos_servicos').select('servico, ligado');
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  const estado: Partial<Record<ServicoExterno, boolean>> = {};
  for (const linha of resposta.data) {
    const lida = linhaDoServico.safeParse(linha);
    if (lida.success && ehServicoExterno(lida.data.servico)) estado[lida.data.servico] = lida.data.ligado;
  }
  return sucesso(estado);
}

export function criarPreferenciasDaContaSupabase(cliente: ClienteSupabase): PreferenciasDaConta {
  return {
    ler: () => lerPreferencias(cliente),
    salvar: (preferencias) => salvarPreferencias(cliente, preferencias),
    lerServicos: () => lerServicos(cliente),
  };
}
