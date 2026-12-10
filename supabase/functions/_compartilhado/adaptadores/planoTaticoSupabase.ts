import { paraDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import type {
  ContextoDaGravacaoDoPlanoTatico,
  GravacaoDoPlanoTatico,
  PedidoDeGravacaoDoPlanoTatico,
  ServidorDoPlanoTatico,
} from '../planoTatico.ts';
import { criarLeitorDaFazendaSupabase } from './leitoresDoNucleoSupabase.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { relogioDoServidor } from './relogio.ts';
import { paraJson } from '../paraJson.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../resposta.ts';

type Cliente = ClienteDoServidor;

function entradaDoPedido(pedido: PedidoDeGravacaoDoPlanoTatico) {
  return {
    periodo: pedido.periodo,
    capacidadeDoConfinamento: pedido.capacidadeDoConfinamento,
    sistemaDoConfinamento: pedido.sistemaDoConfinamento,
    sistemas: pedido.sistemas,
    entradas: pedido.entradas,
    meses: pedido.meses,
  };
}

async function lerCategoriasPermitidas(cliente: Cliente): Promise<ReadonlyArray<string>> {
  const resposta = await cliente.from('categoria_animal_vigente').select('id').eq('tecnica', false);
  return resposta.error === null ? resposta.data.map((linha) => linha.id) : [];
}

async function gravarRascunho(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoPlanoTatico,
  autorId: string,
): Promise<Resultado<GravacaoDoPlanoTatico, FalhaNaFuncao>> {
  const salvo = await cliente.rpc('salvar_rascunho_do_plano_tatico', {
    p_fazenda_id: pedido.fazendaId,
    p_ano: pedido.ano,
    p_entrada: paraJson(entradaDoPedido(pedido)),
    p_autor_id: autorId,
    ...(pedido.revisao === undefined ? {} : { p_revisao_esperada: pedido.revisao }),
  });
  if (salvo.error !== null)
    return { ok: false, erro: falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_salvar' }) };
  return sucesso({ versao: salvo.data, publicada: false });
}

async function gravarPublicado(
  cliente: Cliente,
  pedido: PedidoDeGravacaoDoPlanoTatico,
  { autorId, fuso }: ContextoDaGravacaoDoPlanoTatico,
): Promise<Resultado<GravacaoDoPlanoTatico, FalhaNaFuncao>> {
  const salvo = await cliente.rpc('salvar_rascunho_do_plano_tatico', {
    p_fazenda_id: pedido.fazendaId,
    p_ano: pedido.ano,
    p_entrada: paraJson(entradaDoPedido(pedido)),
    p_autor_id: autorId,
    ...(pedido.revisao === undefined ? {} : { p_revisao_esperada: pedido.revisao }),
  });
  if (salvo.error !== null)
    return { ok: false, erro: falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_salvar' }) };
  const publicado = await cliente.rpc('publicar_plano_tatico', {
    p_fazenda_id: pedido.fazendaId,
    p_ano: pedido.ano,
    p_entrada: paraJson(entradaDoPedido(pedido)),
    p_vigente_desde: paraDiaDaFazenda(relogioDoServidor.agora(), fuso),
    p_autor_id: autorId,
    p_revisao_esperada: salvo.data,
  });
  if (publicado.error !== null) {
    return { ok: false, erro: falhaNaFuncao('conflito_de_versao', { codigo: 'falha_ao_publicar' }) };
  }
  const versao = await cliente.from('documento_versao').select('numero').eq('id', publicado.data).maybeSingle();
  return sucesso({ versao: versao.error === null ? (versao.data?.numero ?? salvo.data) : salvo.data, publicada: true });
}

export function criarServidorDoPlanoTatico(cliente: Cliente): ServidorDoPlanoTatico {
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    lerFazenda: criarLeitorDaFazendaSupabase(cliente),
    lerCategoriasPermitidas: () => lerCategoriasPermitidas(cliente),
    gravar: (pedido, contexto) =>
      pedido.acao === 'publicar'
        ? gravarPublicado(cliente, pedido, contexto)
        : gravarRascunho(cliente, pedido, contexto.autorId),
  };
}
