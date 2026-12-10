import type {
  DadosDaTela,
  DadosDoConsolidadoDaTelaDeVisao,
  FalhaDeConexao,
  Leitura,
  TomDaTelaDeVisao,
} from '@central/aplicacao';
import {
  consolidarFazendasDoCliente,
  falha,
  sucesso,
  type ConsolidadoDoCliente,
  type FazendaParaConsolidarDoCliente,
  type Resultado,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { rotuloDaLinhaDeBase } from './antesEDepoisDoPbc.ts';
import type { DependenciasDoPbc } from './auxiliaresDoPbc.ts';
import { areaEfetivaTotal, formatar } from './blocosDoPbc.ts';
import { criarLeitorDaLeituraDoPbc } from './leitorDoPbc.ts';
import type { LeituraDoPbc } from './pbcDaFazenda.ts';

type FazendaDoCliente = { readonly id: string; readonly nome: string };

function tomDoIndice(valor: number): TomDaTelaDeVisao {
  if (valor >= 85) return 'ok';
  return valor >= 70 ? 'warning' : 'danger';
}

function indiceDaLeitura(leitura: LeituraDoPbc): number | null {
  if (leitura.indice.length === 0) return null;
  return Math.round(leitura.indice.reduce((soma, item) => soma + item.percentual, 0) / leitura.indice.length);
}

function totalDaLotacao(consolidado: ConsolidadoDoCliente): DadosDoConsolidadoDaTelaDeVisao['totais'][number] {
  if (consolidado.lotacao === null) {
    return {
      rotulo: 'Lotação ponderada',
      valor: 'sem base',
      unidade: null,
      detalhe: 'nenhuma fazenda com área efetiva',
      tom: 'estimado',
    };
  }
  return {
    rotulo: 'Lotação ponderada',
    valor: formatar(consolidado.lotacao.uaPorHa, 2),
    unidade: 'UA/ha',
    detalhe: `${String(consolidado.lotacao.fazendasNaConta)} de ${String(consolidado.fazendas)} fazendas · UA total ÷ área total`,
    tom: 'neutro',
  };
}

export function consolidadoDaTela(cliente: string, consolidado: ConsolidadoDoCliente): DadosDoConsolidadoDaTelaDeVisao {
  return {
    cliente,
    fazendas: consolidado.fazendas,
    totais: [
      { rotulo: 'Cabeças', valor: formatar(consolidado.cabecas, 0), unidade: 'cab', detalhe: null, tom: 'neutro' },
      { rotulo: 'UA total', valor: formatar(consolidado.ua, 0), unidade: 'UA', detalhe: null, tom: 'neutro' },
      {
        rotulo: 'Área efetiva',
        valor: formatar(consolidado.areaEfetivaHa, 0),
        unidade: 'ha',
        detalhe: null,
        tom: 'neutro',
      },
      totalDaLotacao(consolidado),
      {
        rotulo: 'Entregas recebidas',
        valor: formatar(consolidado.entregasRecebidas, 0),
        unidade: null,
        detalhe: null,
        tom: 'neutro',
      },
    ],
    porFazenda: consolidado.porFazenda.map((fazenda) => ({
      fazendaId: fazenda.fazendaId,
      nome: fazenda.nome,
      indice:
        fazenda.indiceDeExecucao === null
          ? { valor: 'sem base', tom: 'estimado' }
          : { valor: String(fazenda.indiceDeExecucao), tom: tomDoIndice(fazenda.indiceDeExecucao) },
      alertasCriticos:
        fazenda.alertasCriticos === 0
          ? { valor: 'nenhum', tom: 'ok' }
          : { valor: `${String(fazenda.alertasCriticos)} críticos`, tom: 'danger' },
      linhaDeBase: rotuloDaLinhaDeBase(fazenda.linhaDeBase),
      naLotacao: fazenda.naLotacao ? 'sim' : 'nao',
    })),
  };
}

async function lerFazendasDoCliente(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<{ readonly nome: string; readonly fazendas: ReadonlyArray<FazendaDoCliente> }, FalhaDeConexao>> {
  const atual = await cliente.from('fazenda').select('cliente_id').eq('id', fazendaId).maybeSingle();
  if (atual.error !== null) return falha(falhaDaConsulta(atual.status));
  if (atual.data === null) return falha({ codigo: 'falha_no_servidor' });
  const [dono, fazendas] = await Promise.all([
    cliente.from('cliente').select('nome').eq('id', atual.data.cliente_id).maybeSingle(),
    cliente.from('fazenda').select('id, nome').eq('cliente_id', atual.data.cliente_id).eq('ativa', true).order('nome'),
  ]);
  if (fazendas.error !== null) return falha(falhaDaConsulta(fazendas.status));
  return sucesso({ nome: dono.data?.nome ?? 'Cliente', fazendas: fazendas.data });
}

async function contarEntregas(cliente: ClienteSupabase, fazendaId: string): Promise<number | null> {
  const resposta = await cliente
    .from('entrega')
    .select('id', { count: 'exact', head: true })
    .eq('fazenda_id', fazendaId);
  return resposta.error === null ? (resposta.count ?? 0) : null;
}

export function criarLeitorDoConsolidadoDoCliente(dependencias: DependenciasDoPbc) {
  const lerLeitura = criarLeitorDaLeituraDoPbc(dependencias);
  const lerFazenda = async (
    fazenda: FazendaDoCliente,
  ): Promise<Resultado<FazendaParaConsolidarDoCliente, FalhaDeConexao>> => {
    const [leitura, entregas] = await Promise.all([
      lerLeitura(fazenda.id),
      contarEntregas(dependencias.cliente, fazenda.id),
    ]);
    if (!leitura.ok) return leitura;
    if (entregas === null) return falha({ codigo: 'falha_no_servidor' });
    return sucesso({
      fazendaId: fazenda.id,
      nome: fazenda.nome,
      cabecas: leitura.valor.rebanho.cabecas,
      ua: leitura.valor.rebanho.ua,
      areaEfetivaHa: areaEfetivaTotal(leitura.valor.pastos),
      entregasRecebidas: entregas,
      indiceDeExecucao: indiceDaLeitura(leitura.valor),
      alertasCriticos: leitura.valor.alertasCriticos,
      linhaDeBase: leitura.valor.linhaDeBase.periodo,
    });
  };
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoConsolidadoDaTelaDeVisao>> => {
    const doCliente = await lerFazendasDoCliente(dependencias.cliente, fazendaId);
    if (!doCliente.ok) return doCliente;
    const lidas = await Promise.all(doCliente.valor.fazendas.map(lerFazenda));
    const fazendas: FazendaParaConsolidarDoCliente[] = [];
    for (const lida of lidas) {
      if (!lida.ok) return falha(lida.erro);
      fazendas.push(lida.valor);
    }
    return sucesso({
      origem: 'real',
      conteudo: consolidadoDaTela(doCliente.valor.nome, consolidarFazendasDoCliente(fazendas)),
    });
  };
}
