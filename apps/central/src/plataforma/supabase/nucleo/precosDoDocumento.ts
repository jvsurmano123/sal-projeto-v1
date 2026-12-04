import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';

function objeto(valor: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return undefined;
  return Object.fromEntries(Object.entries(valor));
}

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function texto(registro: Readonly<Record<string, unknown>>, chave: string): string | undefined {
  const valor = registro[chave];
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function numero(registro: Readonly<Record<string, unknown>>, chave: string): number | undefined {
  const valor = registro[chave];
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function historicoDo(item: Readonly<Record<string, unknown>>): PrecoDoClienteDaTelaDeEstoque['historico'] {
  return lista(item['historico']).flatMap((linha) => {
    const registro = objeto(linha);
    if (registro === undefined) return [];
    const valeDesde = texto(registro, 'valeDesde');
    const preco = numero(registro, 'preco');
    if (valeDesde === undefined || preco === undefined) return [];
    return [{ valeDesde, preco, fornecedor: texto(registro, 'fornecedor') ?? 'Máxima' }];
  });
}

export function precosDoConteudo(conteudo: unknown): ReadonlyArray<PrecoDoClienteDaTelaDeEstoque> {
  const registro = objeto(conteudo);
  return lista(registro?.['precos']).flatMap((item) => {
    const preco = objeto(item);
    if (preco === undefined) return [];
    const id = texto(preco, 'id');
    const insumo = texto(preco, 'insumo');
    const valor = numero(preco, 'preco');
    const valeDesdeIso = texto(preco, 'valeDesdeIso');
    if (id === undefined || insumo === undefined || valor === undefined || valeDesdeIso === undefined) return [];
    return [
      {
        id,
        insumo,
        unidade: texto(preco, 'unidade') ?? 't',
        preco: valor,
        tabelaMaxima: numero(preco, 'tabelaMaxima') ?? null,
        valeDesdeIso,
        fornecedor: texto(preco, 'fornecedor') ?? 'Máxima',
        historico: historicoDo(preco),
      },
    ];
  });
}
