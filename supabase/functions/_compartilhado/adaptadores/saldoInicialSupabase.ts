import type { RepositorioDoSaldoInicial } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { resultadoDaGravacao } from './repositoriosDaGestaoSupabase.ts';

const SEM_PERMISSAO = '42501';
const RECUSADO = '23514';
const NAO_ENCONTRADO = 'P0002';

const esquemaDaSituacao = z.object({
  fazenda_aberta: z.boolean(),
  insumo_ativo: z.boolean(),
  ja_tem_saldo_inicial: z.boolean(),
});

function lerSituacao(cliente: ClienteDoServidor): RepositorioDoSaldoInicial['lerSituacao'] {
  return async (fazendaId, insumoId) => {
    const { data, error, status } = await cliente.rpc('situacao_do_saldo_inicial', {
      p_fazenda_id: fazendaId,
      p_insumo_id: insumoId,
    });
    if (error !== null) return falha(falhaDoSupabase(status));
    const [linha] = z.array(esquemaDaSituacao).parse(data);
    if (linha === undefined) return sucesso(null);
    return sucesso({
      fazendaId,
      fazendaAberta: linha.fazenda_aberta,
      insumoAtivo: linha.insumo_ativo,
      jaTemSaldoInicial: linha.ja_tem_saldo_inicial,
    });
  };
}

function recusaDoBanco(codigo: string, mensagem: string, fazendaId: string) {
  if (codigo === SEM_PERMISSAO && mensagem.includes('central.saldo_inicial: sem permissão')) {
    return { codigo: 'acao_fora_do_perfil', acao: 'gravar_saldo_inicial_da_implantacao', fazendaId } as const;
  }
  if (codigo === RECUSADO && mensagem.includes('fazenda_ja_aberta')) return { codigo: 'fazenda_ja_aberta' } as const;
  if (codigo === RECUSADO && mensagem.includes('saldo_inicial_ja_gravado')) {
    return { codigo: 'saldo_inicial_ja_gravado' } as const;
  }
  return codigo === NAO_ENCONTRADO ? ({ codigo: 'registro_nao_encontrado' } as const) : null;
}

function gravar(cliente: ClienteDoServidor): RepositorioDoSaldoInicial['gravar'] {
  return async ({ chave, fazendaId, insumoId, quilos, autorId }) => {
    const { data, error, status } = await cliente.rpc('gravar_saldo_inicial_da_implantacao', {
      p_chave: chave,
      p_fazenda_id: fazendaId,
      p_insumo_id: insumoId,
      p_quilos: quilos,
      p_autor_id: autorId,
    });
    if (error === null) return sucesso({ gravadoEm: new Date(data).toISOString() });
    const recusa = recusaDoBanco(error.code, error.message, fazendaId);
    if (recusa !== null) return falha(recusa);
    const gravado = resultadoDaGravacao({ error, status });
    return gravado.ok ? falha({ codigo: 'registro_recusado' }) : gravado;
  };
}

export function criarRepositorioDoSaldoInicialSupabase(cliente: ClienteDoServidor): RepositorioDoSaldoInicial {
  return { lerSituacao: lerSituacao(cliente), gravar: gravar(cliente) };
}
