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

function consultarEstrutura(cliente: ClienteSupabase, fazendaId: string) {
  return Promise.all([
    cliente.from('fazenda').select('nome').eq('id', fazendaId).maybeSingle(),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
    cliente
      .from('pasto')
      .select('id, retiro_id, nome, area_oficial_ha, area_calculada_ha, vale_a_calculada')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('curral')
      .select('id, retiro_id, nome, sistema_de_terminacao_id')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('cocho')
      .select('id, nome, pasto_id, principal')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('pluviometro')
      .select('id, retiro_id, nome')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('sistema_de_terminacao')
      .select('id, nome')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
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
}

export function criarLeitorDaEstrutura(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaEstruturaDaTelaDeCadastro>> => {
    const [
      fazenda,
      retiros,
      pastos,
      currais,
      cochos,
      pluviometros,
      sistemas,
      capatazes,
      racas,
      parametros,
      forrageiras,
    ] = await consultarEstrutura(cliente, fazendaId);
    const respostas = [
      fazenda,
      retiros,
      pastos,
      currais,
      cochos,
      pluviometros,
      sistemas,
      capatazes,
      racas,
      parametros,
      forrageiras,
    ];
    const erro = respostas.find((resposta) => resposta.error !== null);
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
        currais: vazio(currais.data),
        cochos: vazio(cochos.data),
        pluviometros: vazio(pluviometros.data),
        sistemas: vazio(sistemas.data),
        capatazes: vazio(capatazes.data),
        nomes: nomesPorId,
        forrageiras: forrageirasDosPastos(parametros.data, nomesDaForrageira),
        racasAtivas: vazio(racas.data).length,
      }),
    });
  };
}
