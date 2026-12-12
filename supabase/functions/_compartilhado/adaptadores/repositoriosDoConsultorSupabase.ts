import type { Leitura, RepositorioDaGestao } from '@central/aplicacao';
import { esquemaDaLinhaDaDespesa } from '@central/contratos';
import {
  falha,
  FUSOS_DO_BRASIL,
  sucesso,
  type ClienteNovo,
  type FusoDoBrasil,
  type DespesaDoConsultor,
  type LoteDaImplantacao,
  type RetiroDaImplantacao,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { argumentos, converter, criarConsultaDaChave, resultadoDaGravacao } from './repositoriosDaGestaoSupabase.ts';
import { paraJson } from '../paraJson.ts';

export type ItemDaImplantacao = RetiroDaImplantacao | LoteDaImplantacao;

async function lerDespesa(cliente: ClienteDoServidor, id: string): Leitura<DespesaDoConsultor | null> {
  const [lida, partes] = await Promise.all([
    cliente.from('despesa_do_consultor').select().eq('id', id).maybeSingle(),
    cliente.from('despesa_parte').select('id, cliente_id, valor, repassar').eq('despesa_id', id),
  ]);
  if (lida.error !== null) return falha(falhaDoSupabase(lida.status));
  if (lida.data === null) return sucesso(null);
  const base = esquemaDaLinhaDaDespesa.parse(lida.data);
  if (partes.error !== null) return falha(falhaDoSupabase(partes.status));
  return sucesso({
    ...base,
    partes: partes.data.map((parte) => ({
      id: parte.id,
      clienteId: parte.cliente_id ?? '',
      valor: parte.valor,
      repassar: parte.repassar,
    })),
  });
}

export function criarRepositorioDasDespesasSupabase(
  cliente: ClienteDoServidor,
): RepositorioDaGestao<DespesaDoConsultor> {
  return {
    ler: (id) => lerDespesa(cliente, id),
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(
        await cliente.rpc('gravar_despesa_com_partes', {
          ...argumentos(gravacao),
          p_partes: paraJson(gravacao.registro.partes),
        }),
      ),
  };
}

async function lerClienteNovo(cliente: ClienteDoServidor, id: string): Leitura<ClienteNovo | null> {
  const [lido, fazendas, atribuicao, socios] = await Promise.all([
    cliente.from('cliente').select('id, nome, tipo_pessoa, cpf_cnpj').eq('id', id).maybeSingle(),
    cliente.from('fazenda').select('id, nome, fuso').eq('cliente_id', id),
    cliente.from('atribuicao_cliente').select('consultor_id').eq('cliente_id', id).eq('tipo', 'responsavel').limit(1),
    cliente.from('socio_do_cliente').select('nome').eq('cliente_id', id).order('criado_em'),
  ]);
  const falhou = [lido, fazendas, atribuicao, socios].find((resposta) => resposta.error !== null);
  if (falhou !== undefined) return falha(falhaDoSupabase(falhou.status));
  if (lido.data === null) return sucesso(null);
  return sucesso({
    ...clienteDaLinha(lido.data, fazendas.data ?? [], atribuicao.data?.[0]?.consultor_id ?? ''),
    socios: (socios.data ?? []).map((socio) => socio.nome),
  });
}

function fusoLido(fuso: string): FusoDoBrasil {
  return FUSOS_DO_BRASIL.find((conhecido) => conhecido === fuso) ?? 'America/Cuiaba';
}

function clienteDaLinha(
  linha: {
    readonly id: string;
    readonly nome: string;
    readonly tipo_pessoa: string | null;
    readonly cpf_cnpj: string | null;
  },
  fazendas: ReadonlyArray<{ readonly id: string; readonly nome: string; readonly fuso: string }>,
  consultorId: string,
): Omit<ClienteNovo, 'socios'> {
  return {
    id: linha.id,
    versao: 1,
    nome: linha.nome,
    tipoPessoa: linha.tipo_pessoa === 'fisica' ? 'fisica' : 'juridica',
    documento: linha.cpf_cnpj ?? '',
    fazendas: fazendas.map((fazenda) => ({ fazendaId: fazenda.id, nome: fazenda.nome, fuso: fusoLido(fazenda.fuso) })),
    consultorId,
  };
}

export function criarRepositorioDosClientesNovosSupabase(cliente: ClienteDoServidor): RepositorioDaGestao<ClienteNovo> {
  return {
    ler: (id) => lerClienteNovo(cliente, id),
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) => resultadoDaGravacao(await cliente.rpc('guardar_cliente_novo', argumentos(gravacao))),
  };
}

async function lerItemDaImplantacao(cliente: ClienteDoServidor, id: string): Leitura<ItemDaImplantacao | null> {
  const [retiro, lote] = await Promise.all([
    cliente.from('retiro').select('id, fazenda_id, nome').eq('id', id).maybeSingle(),
    cliente.from('lote').select('id, fazenda_id, nome, local_id').eq('id', id).maybeSingle(),
  ]);
  if (retiro.error !== null) return falha(falhaDoSupabase(retiro.status));
  if (retiro.data !== null) {
    return sucesso({ id: retiro.data.id, fazendaId: retiro.data.fazenda_id, versao: 1, nome: retiro.data.nome });
  }
  return converter(lote, (linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: 1,
    nome: linha.nome,
    pastoId: linha.local_id,
    categoriaId: '',
    cabecas: 0,
    composicao: [],
  }));
}

export function criarRepositorioDaImplantacaoSupabase(
  cliente: ClienteDoServidor,
): RepositorioDaGestao<ItemDaImplantacao> {
  return {
    ler: (id) => lerItemDaImplantacao(cliente, id),
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(await cliente.rpc('guardar_item_da_implantacao', argumentos(gravacao))),
  };
}
