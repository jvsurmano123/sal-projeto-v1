import type { LinhaDaPrevisao, PrevisaoDeNucleoDaCarteira } from '../../funcionalidades/consultor/tipos.ts';
import { consumosDoPan, mesesDaJanela, type ConsumoDoPan, type LinhasDoNucleo } from './consumoDoPan.ts';

export type LinhasDaPrevisao = {
  readonly hoje: string;
  readonly clientes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly nucleo: LinhasDoNucleo;
  readonly embalagens: ReadonlyArray<{ readonly suplemento_id: string; readonly peso_kg: number }>;
};

type Grupo = { readonly clienteId: string; readonly nucleo: string; readonly consumos: Array<ConsumoDoPan> };

function somar(listas: ReadonlyArray<ReadonlyArray<number>>) {
  const tamanho = Math.max(0, ...listas.map((lista) => lista.length));
  return Array.from({ length: tamanho }, (_, posicao) =>
    listas.reduce((total, lista) => total + (lista[posicao] ?? 0), 0),
  );
}

function sacosDoGrupo(grupo: Grupo, linhas: LinhasDaPrevisao): ReadonlyArray<number> | null {
  const porConsumo = grupo.consumos.map((consumo) => {
    const peso = linhas.embalagens.find(({ suplemento_id }) => suplemento_id === consumo.suplementoId)?.peso_kg;
    return peso === undefined ? null : consumo.quilos.map((quilos) => Math.ceil(quilos / peso));
  });
  const completos = porConsumo.filter((sacos) => sacos !== null);
  return completos.length === porConsumo.length ? somar(completos) : null;
}

function agruparPorClienteENucleo(consumos: ReadonlyArray<ConsumoDoPan>) {
  const grupos = new Map<string, Grupo>();
  for (const consumo of consumos) {
    const chave = `${consumo.clienteId}:${consumo.suplemento}`;
    const grupo = grupos.get(chave) ?? { clienteId: consumo.clienteId, nucleo: consumo.suplemento, consumos: [] };
    grupo.consumos.push(consumo);
    grupos.set(chave, grupo);
  }
  return grupos;
}

function linhaSemPlano(cliente: LinhasDaPrevisao['clientes'][number]): LinhaDaPrevisao {
  return { id: cliente.id, cliente: cliente.nome, nucleo: null, quilos: [], sacos: [], situacao: 'sem_plano' };
}

function pesoUnico(linhas: LinhasDaPrevisao, consumos: ReadonlyArray<ConsumoDoPan>) {
  const usados = new Set(consumos.map(({ suplementoId }) => suplementoId));
  const pesos = new Set(
    linhas.embalagens.filter(({ suplemento_id }) => usados.has(suplemento_id)).map(({ peso_kg }) => peso_kg),
  );
  return pesos.size === 1 ? ([...pesos][0] ?? null) : null;
}

function rotuloDoMes({ ano, mes }: { readonly ano: number; readonly mes: number }) {
  return `${String(ano)}-${String(mes).padStart(2, '0')}`;
}

export function previsaoDaCarteira(linhas: LinhasDaPrevisao): PrevisaoDeNucleoDaCarteira {
  const janela = mesesDaJanela(linhas.hoje);
  const consumos = consumosDoPan(linhas.nucleo, janela);
  const nomeDo = (clienteId: string) => linhas.clientes.find(({ id }) => id === clienteId)?.nome ?? 'Cliente';
  const comPlano: ReadonlyArray<LinhaDaPrevisao> = [...agruparPorClienteENucleo(consumos)].map(([id, grupo]) => ({
    id,
    cliente: nomeDo(grupo.clienteId),
    nucleo: grupo.nucleo,
    quilos: somar(grupo.consumos.map(({ quilos }) => quilos)).map(Math.round),
    sacos: sacosDoGrupo(grupo, linhas),
    situacao: 'real',
  }));
  const clientesComPlano = new Set(consumos.map(({ clienteId }) => clienteId));
  const semPlano = linhas.clientes.filter(({ id }) => !clientesComPlano.has(id)).map(linhaSemPlano);
  return {
    origem: 'banco',
    meses: janela.map(rotuloDoMes),
    pesoDoSacoKg: pesoUnico(linhas, consumos),
    linhas: [...comPlano, ...semPlano].toSorted(
      (a, b) => a.cliente.localeCompare(b.cliente, 'pt-BR') || (a.nucleo ?? '').localeCompare(b.nucleo ?? '', 'pt-BR'),
    ),
  };
}
