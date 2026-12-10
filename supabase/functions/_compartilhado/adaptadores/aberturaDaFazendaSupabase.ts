import type { RepositorioDaAberturaDaFazenda } from '@central/aplicacao';
import {
  falha,
  ITENS_DO_MINIMO_PARA_ABRIR_FAZENDA,
  recusaDoMinimoParaAbrirFazenda,
  sucesso,
  type ItemDoMinimoParaAbrirFazenda,
} from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { resultadoDaGravacao } from './repositoriosDaGestaoSupabase.ts';

const FALTA_O_MINIMO = '23514';
const SEM_PERMISSAO = '42501';
const PREFIXO_DA_FALTA = 'central.abrir_fazenda: falta ';
const SEM_VINCULO = 'central.abrir_fazenda: sem permissão';

const esquemaDoResumo = z.object({
  fazenda_id: z.string(),
  aberta_em: z.string().nullable(),
  aberta_por: z.string().nullable(),
  retiros: z.number(),
  pastos: z.number(),
  lotes: z.number(),
  lotes_incompletos: z.number(),
  dono_convidado: z.boolean(),
});

function ehItemDoMinimo(valor: string): valor is ItemDoMinimoParaAbrirFazenda {
  return ITENS_DO_MINIMO_PARA_ABRIR_FAZENDA.some((item) => item === valor);
}

export function faltasDaMensagemDoBanco(mensagem: string): ReadonlyArray<ItemDoMinimoParaAbrirFazenda> {
  const inicio = mensagem.indexOf(PREFIXO_DA_FALTA);
  if (inicio < 0) return [];
  return mensagem
    .slice(inicio + PREFIXO_DA_FALTA.length)
    .split(',')
    .map((item) => item.trim())
    .filter(ehItemDoMinimo);
}

function lerResumo(cliente: ClienteDoServidor): RepositorioDaAberturaDaFazenda['lerResumo'] {
  return async (fazendaId) => {
    const { data, error, status } = await cliente.rpc('resumo_para_abrir_fazenda', { p_fazenda_id: fazendaId });
    if (error !== null) return falha(falhaDoSupabase(status));
    const [linha] = z.array(esquemaDoResumo).parse(data);
    if (linha === undefined) return sucesso(null);
    return sucesso({
      fazendaId: linha.fazenda_id,
      abertura:
        linha.aberta_em === null || linha.aberta_por === null
          ? null
          : { abertaEm: new Date(linha.aberta_em).toISOString(), abertaPor: linha.aberta_por },
      retiros: linha.retiros,
      pastos: linha.pastos,
      lotes: linha.lotes,
      lotesIncompletos: linha.lotes_incompletos,
      donoConvidado: linha.dono_convidado,
    });
  };
}

function abrir(cliente: ClienteDoServidor): RepositorioDaAberturaDaFazenda['abrir'] {
  return async ({ chave, fazendaId, autorId }) => {
    const { data, error, status } = await cliente.rpc('abrir_fazenda', {
      p_chave: chave,
      p_fazenda_id: fazendaId,
      p_autor_id: autorId,
    });
    if (error === null) return sucesso({ abertaEm: new Date(data).toISOString(), abertaPor: autorId });
    if (error.code === SEM_PERMISSAO && error.message.includes(SEM_VINCULO)) {
      return falha({ codigo: 'sem_vinculo_com_a_fazenda' });
    }
    const recusa =
      error.code === FALTA_O_MINIMO ? recusaDoMinimoParaAbrirFazenda(faltasDaMensagemDoBanco(error.message)) : null;
    if (recusa !== null) return falha(recusa);
    const gravado = resultadoDaGravacao({ error, status });
    return gravado.ok ? falha({ codigo: 'registro_recusado' }) : gravado;
  };
}

export function criarRepositorioDaAberturaDaFazendaSupabase(
  cliente: ClienteDoServidor,
): RepositorioDaAberturaDaFazenda {
  return { lerResumo: lerResumo(cliente), abrir: abrir(cliente) };
}
