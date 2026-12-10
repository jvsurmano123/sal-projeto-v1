import type { DadosDaDietaDaTelaDeNutricao, FalhaDeConexao, Leitura } from '@central/aplicacao';
import { sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { lerRegistro } from '../cliente-rebanho/payloadDoEvento.ts';

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' ? valor : undefined;
}

function numero(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function nomes(valor: unknown): ReadonlyArray<string> {
  return lista(valor).flatMap((item) => {
    const nome = texto(item);
    return nome === undefined ? [] : [nome];
  });
}

function datasDeCompra(valor: unknown): Readonly<Record<string, string>> {
  const registro = lerRegistro(valor);
  if (registro === undefined) return {};
  return Object.fromEntries(
    Object.entries(registro).flatMap(([nome, data]) => {
      const lido = texto(data);
      return lido === undefined ? [] : [[nome, lido] as const];
    }),
  );
}

function composicao(valor: unknown): Readonly<Record<string, number>> {
  const registro = lerRegistro(valor);
  if (registro === undefined) return {};
  return Object.fromEntries(
    Object.entries(registro).flatMap(([nome, percentual]) => {
      const lido = numero(percentual);
      return lido === undefined ? [] : [[nome, lido] as const];
    }),
  );
}

function fases(valor: unknown): DadosDaDietaDaTelaDeNutricao['sistemas'][number]['fases'] {
  return lista(valor).flatMap((item) => {
    const linha = lerRegistro(item);
    const nome = texto(linha?.['nome']);
    const dias = numero(linha?.['dias']);
    const kg = numero(linha?.['kgPorCabecaDia']);
    if (linha === undefined || nome === undefined || dias === undefined || kg === undefined) return [];
    return [{ nome, dias, kgPorCabecaDia: kg, composicaoPct: composicao(linha['composicaoPct']) }];
  });
}

function sistemas(valor: unknown): DadosDaDietaDaTelaDeNutricao['sistemas'] {
  return lista(valor).flatMap((item) => {
    const linha = lerRegistro(item);
    const id = texto(linha?.['id']);
    const nome = texto(linha?.['nome']);
    if (linha === undefined || id === undefined || nome === undefined) return [];
    return [
      {
        id,
        nome,
        descricao: texto(linha['descricao']) ?? '',
        ingredientes: nomes(linha['ingredientes']),
        fases: fases(linha['fases']),
        entradas: numero(linha['entradas']) ?? 0,
        origemDasEntradas: texto(linha['origemDasEntradas']) ?? '',
        periodo: texto(linha['periodo']) ?? '',
        comprarAte: datasDeCompra(linha['comprarAte']),
      },
    ];
  });
}

export function sistemasDaDietaPlanejada(conteudo: unknown): DadosDaDietaDaTelaDeNutricao['sistemas'] {
  return sistemas(lerRegistro(conteudo)?.['sistemas']);
}

export async function lerDietaDaPagina(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<DadosDaDietaDaTelaDeNutricao, FalhaDeConexao>> {
  const resposta = await cliente.from('dieta_planejada').select('conteudo').eq('fazenda_id', fazendaId).maybeSingle();
  if (resposta.error !== null) return { ok: false, erro: falhaDaConsulta(resposta.status) };
  return sucesso({ sistemas: sistemasDaDietaPlanejada(resposta.data?.conteudo) });
}

export type LeitorDaDieta = (fazendaId: string) => Leitura<DadosDaDietaDaTelaDeNutricao>;
