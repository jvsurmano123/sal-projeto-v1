import type { GeracaoDoDocumentoDeDespesas } from '@central/contratos';
import type { GeradorDeId, Relogio } from '@central/aplicacao';
import { sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { mesNormalizado, rotuloDoMes } from './competencia.ts';
import { lerDocumentoDoExtrato, subirDocumentoDeDespesas } from './documentosDaDespesaSupabase.ts';
import {
  lerExtratoDoCliente,
  lerExtratoParaODocumento,
  lerExtratosAfetadosPelaDespesa,
  type ExtratoDaParte,
} from './extratoDoClienteSupabase.ts';
import { lerNomeDoCliente, lerNomesDasVisitas } from './leituraDasDespesasSupabase.ts';
import { agoraLegivel, linhaDoExtrato, somar } from './linhasDaDespesa.ts';
import { gerarPdfDasDespesas, type DocumentoDeDespesas } from './pdfDasDespesas.ts';
import type { EntradaDoExtrato, FalhaDasDespesas } from '../despesasDoServidor.ts';

export type DependenciasDoExtrato = {
  readonly cliente: ClienteDoServidor;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

type ExtratoParaGuardar = {
  readonly clienteId: string;
  readonly mes: string;
  readonly geradoPor: string;
  readonly itens: ReadonlyArray<ExtratoDaParte>;
};

export function nomesDoExtrato(
  cliente: ClienteDoServidor,
  partes: ReadonlyArray<ExtratoDaParte>,
): Promise<ReadonlyMap<string, string>> {
  const visitas = [...new Set(partes.flatMap((parte) => parte.visitaId ?? []))];
  return lerNomesDasVisitas(cliente, visitas);
}

async function documentoDoExtrato(
  dependencias: DependenciasDoExtrato,
  extrato: ExtratoParaGuardar,
): Promise<DocumentoDeDespesas> {
  const cliente = await lerNomeDoCliente(dependencias.cliente, extrato.clienteId);
  const nomes = await nomesDoExtrato(dependencias.cliente, extrato.itens);
  const linhas = extrato.itens.map((parte) => linhaDoExtrato(parte, nomes));
  return {
    titulo: 'Extrato de despesas repassadas',
    subtitulo: `${cliente} · competência ${rotuloDoMes(extrato.mes)}`,
    geradoEm: agoraLegivel(dependencias.relogio),
    linhas,
    total: somar(linhas),
    rodape:
      'Só as partes repassadas ao cliente e aprovadas pelo gestor entram neste extrato (D-980).\nCobrança e contestação ficam fora do sistema.',
  };
}

async function guardarExtrato(
  dependencias: DependenciasDoExtrato,
  extrato: ExtratoParaGuardar,
): Promise<Resultado<GeracaoDoDocumentoDeDespesas, FalhaDasDespesas>> {
  const anterior = await lerDocumentoDoExtrato(dependencias.cliente, {
    clienteId: extrato.clienteId,
    competencia: extrato.mes,
  });
  if (!anterior.ok) return anterior;
  const pdf = await gerarPdfDasDespesas(await documentoDoExtrato(dependencias, extrato));
  const gerado = await subirDocumentoDeDespesas(dependencias.cliente, dependencias.ids, {
    tipo: 'extrato',
    competencia: extrato.mes,
    clienteId: extrato.clienteId,
    consultorId: null,
    geradoPor: extrato.geradoPor,
    pdf,
  });
  if (gerado.ok && anterior.valor === null) {
    await dependencias.cliente.rpc('avisar_extrato_disponivel', {
      p_cliente_id: extrato.clienteId,
      p_documento_id: gerado.valor.documentoId,
      p_competencia: extrato.mes,
    });
  }
  return gerado;
}

export async function gerarExtrato(
  dependencias: DependenciasDoExtrato,
  entrada: EntradaDoExtrato,
): Promise<Resultado<GeracaoDoDocumentoDeDespesas, FalhaDasDespesas>> {
  const mes = mesNormalizado(entrada.competencia);
  const itens = await lerExtratoDoCliente(dependencias.cliente, { ...entrada, competencia: mes });
  if (!itens.ok) return itens;
  if (itens.valor.length === 0) return sucesso({ itens: [], documentoId: null });
  return guardarExtrato(dependencias, {
    clienteId: entrada.clienteId,
    mes,
    geradoPor: entrada.usuarioId,
    itens: itens.valor,
  });
}

export async function gerarExtratosDaDespesaAprovada(
  dependencias: DependenciasDoExtrato,
  aprovacao: { readonly despesaId: string; readonly decisorId: string },
): Promise<void> {
  const afetados = await lerExtratosAfetadosPelaDespesa(dependencias.cliente, aprovacao.despesaId);
  for (const { clienteId, competencia } of afetados) {
    const itens = await lerExtratoParaODocumento(dependencias.cliente, { clienteId, competencia });
    if (itens.ok && itens.valor.length > 0) {
      await guardarExtrato(dependencias, {
        clienteId,
        mes: competencia,
        geradoPor: aprovacao.decisorId,
        itens: itens.valor,
      });
    }
  }
}
