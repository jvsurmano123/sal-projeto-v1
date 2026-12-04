import type {
  DadosDosHistoricosDaTelaDeRebanho,
  EnvioDoEventoDaTelaDeRebanho,
  EventoDoRebanhoDaTelaDeRebanho,
  MesDoHistoricoDaTelaDeRebanho,
  TipoDeEventoDoRebanhoDaTelaDeRebanho,
} from '@central/aplicacao';
import {
  formatarDia,
  type LinhaDoEventoDaPagina,
  type LinhaDoLoteParaCadastro,
  type LinhaDoPastoDaPagina,
} from './linhas.ts';
import { lerLista, lerNumero, lerRegistro, lerTexto } from './payloadDoEvento.ts';

const MESES_LONGOS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

const TIPOS_DO_HISTORICO: Readonly<Record<string, TipoDeEventoDoRebanhoDaTelaDeRebanho>> = {
  nascimento: 'nascimento',
  morte: 'morte',
  transferencia: 'transferencia',
  contagem_ajustada: 'ajuste',
  correcao: 'ajuste',
};

function tipoDoEvento(tipo: string): TipoDeEventoDoRebanhoDaTelaDeRebanho | undefined {
  return Object.hasOwn(TIPOS_DO_HISTORICO, tipo) ? TIPOS_DO_HISTORICO[tipo] : undefined;
}

function situacaoDoEvento(evento: LinhaDoEventoDaPagina): EnvioDoEventoDaTelaDeRebanho {
  if (evento.situacao === 'em_revisao' || evento.situacao === 'rejeitado') return 'com-problema';
  if (evento.situacao === 'aguardando_aprovacao') return 'reversao-pendente';
  return 'enviado';
}

function acaoDoEvento(evento: LinhaDoEventoDaPagina): EventoDoRebanhoDaTelaDeRebanho['acao'] {
  if (evento.situacao === 'em_revisao' || evento.situacao === 'rejeitado') return 'Corrigir';
  if (evento.situacao === 'aceito') return 'Reverter';
  return null;
}

function linhasDoPayload(evento: LinhaDoEventoDaPagina): ReadonlyArray<Readonly<Record<string, unknown>>> {
  return lerLista(lerRegistro(evento.payload)?.['linhas']).flatMap((linha) => {
    const registro = lerRegistro(linha);
    return registro === undefined ? [] : [registro];
  });
}

function quantidadeDoEvento(evento: LinhaDoEventoDaPagina): number {
  if (evento.tipo === 'morte') return lerNumero(lerRegistro(evento.payload)?.['cabecas']) ?? 0;
  if (evento.tipo === 'contagem_ajustada' || evento.tipo === 'correcao') {
    return (
      lerNumero(lerRegistro(evento.payload)?.['diferenca']) ?? lerNumero(lerRegistro(evento.payload)?.['cabecas']) ?? 0
    );
  }
  return linhasDoPayload(evento).reduce((total, linha) => total + (lerNumero(linha['cabecas']) ?? 0), 0);
}

function nascimentosDoEvento(evento: LinhaDoEventoDaPagina): { readonly machos: number; readonly femeas: number } {
  return linhasDoPayload(evento).reduce<{ machos: number; femeas: number }>(
    (total, linha) => {
      const cabecas = lerNumero(linha['cabecas']) ?? 0;
      return linha['sexo'] === 'macho'
        ? { machos: total.machos + cabecas, femeas: total.femeas }
        : linha['sexo'] === 'femea'
          ? { machos: total.machos, femeas: total.femeas + cabecas }
          : total;
    },
    { machos: 0, femeas: 0 },
  );
}

function loteDoEvento(evento: LinhaDoEventoDaPagina, lotes: ReadonlyMap<string, string>): string {
  const payload = lerRegistro(evento.payload);
  const loteId = lerTexto(payload?.['loteId']);
  return (loteId === undefined ? undefined : lotes.get(loteId)) ?? lerTexto(payload?.['novoNome']) ?? 'Lote removido';
}

function destinoDoEvento(
  evento: LinhaDoEventoDaPagina,
  pastos: ReadonlyMap<string, LinhaDoPastoDaPagina>,
): string | undefined {
  const destinos = lerLista(lerRegistro(evento.payload)?.['destinos']);
  const primeiro = lerRegistro(destinos[0]);
  const pastoId = lerTexto(primeiro?.['pastoId']);
  return pastoId === undefined ? undefined : pastos.get(pastoId)?.nome;
}

function detalheDoEvento(
  evento: LinhaDoEventoDaPagina,
  lote: string,
  pastos: ReadonlyMap<string, LinhaDoPastoDaPagina>,
): string {
  if (evento.tipo === 'nascimento') {
    const { machos, femeas } = nascimentosDoEvento(evento);
    return `${String(machos)} M · ${String(femeas)} F · nascimento no lote ${lote}`;
  }
  if (evento.tipo === 'morte') {
    return lerTexto(lerRegistro(evento.payload)?.['observacao']) ?? 'Morte registrada no lote';
  }
  if (evento.tipo === 'transferencia') {
    const destino = destinoDoEvento(evento, pastos);
    return destino === undefined ? 'Transferência de lote' : `Destino: ${destino}`;
  }
  return 'Contagem ajustada no lote';
}

function mesDoEvento(dia: string): string {
  return dia.slice(0, 7);
}

function rotuloDoMesLongo(mes: string): string {
  const [ano, numero] = mes.split('-');
  const indice = Number(numero) - 1;
  return `${MESES_LONGOS[indice] ?? numero ?? mes} ${ano ?? ''}`.trim();
}

function montarMeses(eventos: ReadonlyArray<LinhaDoEventoDaPagina>): ReadonlyArray<MesDoHistoricoDaTelaDeRebanho> {
  const porMes = new Map<string, { eventos: number; nascimentos: number; mortes: number }>();
  for (const evento of eventos) {
    const mes = mesDoEvento(evento.dia_fato);
    const atual = porMes.get(mes) ?? { eventos: 0, nascimentos: 0, mortes: 0 };
    porMes.set(mes, {
      eventos: atual.eventos + 1,
      nascimentos: atual.nascimentos + (evento.tipo === 'nascimento' ? quantidadeDoEvento(evento) : 0),
      mortes: atual.mortes + (evento.tipo === 'morte' ? quantidadeDoEvento(evento) : 0),
    });
  }
  return [...porMes.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([id, contagem]) => ({ id, rotulo: rotuloDoMesLongo(id), ...contagem }));
}

function periodoDosEventos(eventos: ReadonlyArray<LinhaDoEventoDaPagina>): string {
  const dias = eventos.map((evento) => evento.dia_fato).sort();
  const primeiro = dias[0];
  const ultimo = dias.at(-1);
  if (primeiro === undefined || ultimo === undefined) return 'sem eventos';
  return `${formatarDia(primeiro)}/${primeiro.slice(0, 4)} – ${formatarDia(ultimo)}/${ultimo.slice(0, 4)}`;
}

function eventoDaTela({
  evento,
  mapaDeLotes,
  mapaDePastos,
  nomes,
}: {
  readonly evento: LinhaDoEventoDaPagina;
  readonly mapaDeLotes: ReadonlyMap<string, string>;
  readonly mapaDePastos: ReadonlyMap<string, LinhaDoPastoDaPagina>;
  readonly nomes: ReadonlyMap<string, string>;
}): EventoDoRebanhoDaTelaDeRebanho | undefined {
  const tipo = tipoDoEvento(evento.tipo);
  if (tipo === undefined) return undefined;
  const lote = loteDoEvento(evento, mapaDeLotes);
  return {
    id: evento.id,
    mes: mesDoEvento(evento.dia_fato),
    dia: formatarDia(evento.dia_fato),
    tipo,
    lote,
    detalhe: detalheDoEvento(evento, lote, mapaDePastos),
    quantidade: quantidadeDoEvento(evento),
    pasto: mapaDePastos.get(lerTexto(lerRegistro(evento.payload)?.['pastoId']) ?? '')?.nome ?? '—',
    registradoPor: nomes.get(evento.autor_id) ?? 'Equipe da fazenda',
    envio: situacaoDoEvento(evento),
    acao: acaoDoEvento(evento),
  };
}

function eventosDaTela({
  doRebanho,
  mapaDeLotes,
  mapaDePastos,
  nomes,
}: {
  readonly doRebanho: ReadonlyArray<LinhaDoEventoDaPagina>;
  readonly mapaDeLotes: ReadonlyMap<string, string>;
  readonly mapaDePastos: ReadonlyMap<string, LinhaDoPastoDaPagina>;
  readonly nomes: ReadonlyMap<string, string>;
}): ReadonlyArray<EventoDoRebanhoDaTelaDeRebanho> {
  return doRebanho.flatMap((evento) => {
    const daTela = eventoDaTela({ evento, mapaDeLotes, mapaDePastos, nomes });
    return daTela === undefined ? [] : [daTela];
  });
}

function nascimentosDoPeriodo(doRebanho: ReadonlyArray<LinhaDoEventoDaPagina>) {
  return doRebanho
    .filter((evento) => evento.tipo === 'nascimento')
    .map(nascimentosDoEvento)
    .reduce((total, atual) => ({ machos: total.machos + atual.machos, femeas: total.femeas + atual.femeas }), {
      machos: 0,
      femeas: 0,
    });
}

export function mapearHistoricos({
  eventos,
  lotes,
  pastos,
  nomes,
  rebanhoAtual,
}: {
  readonly eventos: ReadonlyArray<LinhaDoEventoDaPagina>;
  readonly lotes: ReadonlyArray<LinhaDoLoteParaCadastro>;
  readonly pastos: ReadonlyArray<LinhaDoPastoDaPagina>;
  readonly nomes: ReadonlyMap<string, string>;
  readonly rebanhoAtual: number;
}): DadosDosHistoricosDaTelaDeRebanho {
  const mapaDeLotes = new Map(lotes.map((lote) => [lote.id, `${lote.codigo} · ${lote.nome}`]));
  const mapaDePastos = new Map(pastos.map((pasto) => [pasto.id, pasto]));
  const doRebanho = eventos.filter((evento) => tipoDoEvento(evento.tipo) !== undefined);
  const nascimentos = nascimentosDoPeriodo(doRebanho);
  const meses = montarMeses(doRebanho);
  const maior = [...meses].sort((a, b) => b.nascimentos - a.nascimentos)[0];
  const mortes = doRebanho
    .filter((evento) => evento.tipo === 'morte')
    .reduce((total, evento) => total + quantidadeDoEvento(evento), 0);
  const percentual = rebanhoAtual === 0 ? 0 : (mortes / rebanhoAtual) * 100;
  return {
    periodo: periodoDosEventos(doRebanho),
    nascimentosMacho: nascimentos.machos,
    nascimentosFemea: nascimentos.femeas,
    mesesComNascimento: Math.max(1, meses.filter((mes) => mes.nascimentos > 0).length),
    maiorMes: { rotulo: maior?.rotulo ?? '—', nascimentos: maior?.nascimentos ?? 0 },
    mortesNoPeriodo: mortes,
    percentualDeMortes: `${percentual.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% do rebanho`,
    contagemDeAjustes: doRebanho.filter((evento) => evento.tipo === 'contagem_ajustada' || evento.tipo === 'correcao')
      .length,
    contagemDeTransferencias: doRebanho.filter((evento) => evento.tipo === 'transferencia').length,
    meses,
    eventos: eventosDaTela({ doRebanho, mapaDeLotes, mapaDePastos, nomes }),
  };
}
