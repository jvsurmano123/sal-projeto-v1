import type { DadosDaEstruturaDaTelaDeCadastro, DadosDaTela, Leitura } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerNomes } from '../fazendaDoDono/consultasDaFazenda.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { estruturaDaFazenda, type ForrageiraDoPasto } from './estruturaDaFazenda.ts';

function vazio<T>(linhas: readonly T[] | null): readonly T[] {
  return linhas ?? [];
}

export function forrageirasDosPastos(
  parametros: ReadonlyArray<{ readonly pasto_id: string; readonly forrageira_id: string }> | null,
  nomes: ReadonlyMap<string, string>,
): readonly ForrageiraDoPasto[] {
  return vazio(parametros).flatMap((parametro) => {
    const nome = nomes.get(parametro.forrageira_id);
    return nome === undefined ? [] : [{ pasto_id: parametro.pasto_id, nome }];
  });
}

export function criarLeitorDaEstrutura(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaEstruturaDaTelaDeCadastro>> => {
    const [fazenda, retiros, pastos, cochos, pluviometros, capatazes, racas, parametros, forrageiras] =
      await Promise.all([
        cliente.from('fazenda').select('nome').eq('id', fazendaId).maybeSingle(),
        cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
        cliente
          .from('pasto')
          .select('id, retiro_id, nome, area_oficial_ha')
          .eq('fazenda_id', fazendaId)
          .eq('ativo', true)
          .order('nome'),
        cliente.from('cocho').select('pasto_id').eq('fazenda_id', fazendaId).eq('ativo', true),
        cliente.from('pluviometro').select('retiro_id').eq('fazenda_id', fazendaId).eq('ativo', true),
        cliente
          .from('usuario_fazenda')
          .select('usuario_id, retiros')
          .eq('fazenda_id', fazendaId)
          .eq('perfil', 'capataz')
          .eq('ativo', true),
        cliente.from('raca_fazenda').select('id').eq('fazenda_id', fazendaId).eq('ativo', true),
        cliente.from('pasto_parametro').select('pasto_id, forrageira_id').eq('fazenda_id', fazendaId).eq('ativo', true),
        cliente.from('forrageira').select('id, nome'),
      ]);
    const erro = [fazenda, retiros, pastos, cochos, pluviometros, capatazes, racas, parametros, forrageiras].find(
      (resposta) => resposta.error !== null,
    );
    if (erro !== undefined) return falha(falhaDaConsulta(erro.status));
    const nomes = await lerNomes(cliente, fazendaId);
    if (!nomes.ok) return nomes;
    const nomesPorId = new Map(nomes.valor.map((pessoa) => [pessoa.usuarioId, pessoa.nome]));
    const nomesDaForrageira = new Map(vazio(forrageiras.data).map((linha) => [linha.id, linha.nome]));
    return sucesso({
      origem: 'real',
      conteudo: estruturaDaFazenda({
        fazenda: fazenda.data?.nome ?? null,
        retiros: vazio(retiros.data),
        pastos: vazio(pastos.data),
        cochos: vazio(cochos.data),
        pluviometros: vazio(pluviometros.data),
        capatazes: vazio(capatazes.data),
        nomes: nomesPorId,
        forrageiras: forrageirasDosPastos(parametros.data, nomesDaForrageira),
        racasAtivas: vazio(racas.data).length,
      }),
    });
  };
}
