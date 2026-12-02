import { falha, sucesso } from '@central/dominio';
import type { FazendaComVinculo, LeitorDaCarteira } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase.ts';

const STATUS_SEM_RESPOSTA = 0;

type FazendaLida = {
  readonly id: string;
  readonly nome: string;
  readonly municipio: string | null;
  readonly uf: string | null;
  readonly ativa: boolean;
  readonly cliente: { readonly id: string; readonly nome: string };
};

function paraFazendaComVinculo(fazenda: FazendaLida): FazendaComVinculo {
  return {
    fazendaId: fazenda.id,
    nome: fazenda.nome,
    municipio: fazenda.municipio ?? undefined,
    uf: fazenda.uf ?? undefined,
    ativa: fazenda.ativa,
    clienteId: fazenda.cliente.id,
    clienteNome: fazenda.cliente.nome,
  };
}

export function criarLeitorDaCarteiraSupabase(cliente: ClienteSupabase) {
  return {
    lerFazendasComVinculo: async (usuarioId) => {
      const { data, error, status } = await cliente
        .from('vinculo_fazenda')
        .select('fazenda(id, nome, municipio, uf, ativa, cliente(id, nome))')
        .eq('usuario_id', usuarioId);
      if (error !== null) {
        return falha(status === STATUS_SEM_RESPOSTA ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' });
      }
      return sucesso(data.map((vinculo) => paraFazendaComVinculo(vinculo.fazenda)));
    },
  } satisfies LeitorDaCarteira;
}
