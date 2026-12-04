import type {
  CochoDoLoteDaTelaDeRebanho,
  DadosDosDetalhesDeLoteDaTelaDeRebanho,
  DetalheDoLoteDaTelaDeRebanho,
  GmdDoLoteDaTelaDeRebanho,
} from '@central/aplicacao';
import { mapearDadosDosLotes } from './lotes.ts';
import {
  categoriaDominante,
  composicaoParaDetalhe,
  metaDoLote,
  montarTabelaDeUa,
  pesoDasLinhas,
  resumoDaComposicao,
  totalDeCabecas,
  uaDasLinhas,
} from './composicao.ts';
import {
  diasEntreDatas,
  formatarData,
  formatarDia,
  linhasDoLote,
  mesCurto,
  type LinhaDaCategoriaAnimal,
  type LinhaDoEventoDaPagina,
  type LinhaDoLoteDaPagina,
  type LinhaDoPastoDaPagina,
  type LinhaDoSuplementoDoRebanho,
} from './linhas.ts';
import { lerLista, lerNumero, lerRegistro, lerTexto } from './payloadDoEvento.ts';

export type ContextoDoDetalhe = {
  readonly lotes: ReadonlyArray<LinhaDoLoteDaPagina>;
  readonly pastos: ReadonlyArray<LinhaDoPastoDaPagina>;
  readonly categorias: ReadonlyArray<LinhaDaCategoriaAnimal>;
  readonly eventos: ReadonlyArray<LinhaDoEventoDaPagina>;
  readonly nomes: ReadonlyMap<string, string>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDoRebanho>;
  readonly pesoDoSacoKg: number;
};

function mortesDoLote(eventos: ReadonlyArray<LinhaDoEventoDaPagina>): number {
  return eventos
    .filter((evento) => evento.tipo === 'morte')
    .reduce<number>((total, evento) => total + (lerNumero(lerRegistro(evento.payload)?.['cabecas']) ?? 0), 0);
}

function somaPorSexo(linhas: ReadonlyArray<unknown>, sexo: string): number {
  return linhas.reduce<number>((total, linha) => {
    const registro = lerRegistro(linha);
    return total + (registro?.['sexo'] === sexo ? (lerNumero(registro['cabecas']) ?? 0) : 0);
  }, 0);
}

function textoDoNascimento(payload: ReturnType<typeof lerRegistro>): string {
  const linhas = lerLista(payload?.['linhas']);
  return `Nascimentos · ${String(somaPorSexo(linhas, 'macho'))} M · ${String(somaPorSexo(linhas, 'femea'))} F`;
}

function textoDaMorte(payload: ReturnType<typeof lerRegistro>): string {
  return `Morte · ${String(lerNumero(payload?.['cabecas']) ?? 0)} cab · ${lerTexto(payload?.['observacao']) ?? 'sem observação'}`;
}

function textoDaPesagem(payload: ReturnType<typeof lerRegistro>): string {
  const linhas = lerLista(payload?.['linhas']);
  const peso = linhas.reduce<number>((total, linha) => {
    const registro = lerRegistro(linha);
    return total + (lerNumero(registro?.['pesoMedioKg']) ?? 0);
  }, 0);
  return `Pesagem · ${String(linhas.length)} linha(s) · média ${String(Math.round(peso / Math.max(linhas.length, 1)))} kg`;
}

function descricaoDoEvento(evento: LinhaDoEventoDaPagina, nomes: ReadonlyMap<string, string>): string {
  const payload = lerRegistro(evento.payload);
  if (evento.tipo === 'nascimento') return textoDoNascimento(payload);
  if (evento.tipo === 'morte') return textoDaMorte(payload);
  if (evento.tipo === 'pesagem') return textoDaPesagem(payload);
  if (evento.tipo === 'transferencia') return 'Transferência de lote';
  if (evento.tipo === 'lote_encerrado') return 'Lote encerrado';
  const autor = nomes.get(evento.autor_id) ?? 'Equipe da fazenda';
  return `${evento.tipo.replaceAll('_', ' ')} · ${autor}`;
}

function gmdDoLote(eventos: ReadonlyArray<LinhaDoEventoDaPagina>): ReadonlyArray<GmdDoLoteDaTelaDeRebanho> {
  const pesagens = eventos
    .filter((evento) => evento.tipo === 'pesagem')
    .map((evento) => {
      const linhas = lerLista(lerRegistro(evento.payload)?.['linhas']);
      const total = linhas.reduce<{ quilos: number; animais: number }>(
        (soma, linha) => {
          const registro = lerRegistro(linha);
          const peso = lerNumero(registro?.['pesoMedioKg']) ?? 0;
          const animais = lerNumero(registro?.['animaisPesados']) ?? 0;
          return { quilos: soma.quilos + peso * animais, animais: soma.animais + animais };
        },
        { quilos: 0, animais: 0 },
      );
      return { dia: evento.dia_fato, media: total.animais === 0 ? 0 : total.quilos / total.animais };
    })
    .sort((a, b) => b.dia.localeCompare(a.dia));
  const [ultima, penultima] = pesagens;
  if (ultima === undefined || penultima === undefined) {
    return [
      { rotulo: 'GMD de período', detalhe: 'precisa de duas pesagens', valor: null, semValor: 'sem pesagem' },
      { rotulo: 'GMD de ciclo', detalhe: 'calculado na saída', valor: null, semValor: 'na saída' },
    ];
  }
  const dias = diasEntreDatas(penultima.dia, ultima.dia);
  const variacao = ultima.media - penultima.media;
  return [
    {
      rotulo: 'GMD de período',
      detalhe: `${formatarDia(penultima.dia)} → ${formatarDia(ultima.dia)} · ${String(dias)} dias · ${String(Math.round(penultima.media))} → ${String(Math.round(ultima.media))} kg`,
      valor: `${(variacao / dias).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg/dia`,
      semValor: '',
    },
    { rotulo: 'GMD de ciclo', detalhe: 'calculado na saída', valor: null, semValor: 'na saída' },
  ];
}

function cochosDoLote({
  lote,
  categorias,
  suplementos,
  pesoDoSacoKg,
}: {
  readonly lote: LinhaDoLoteDaPagina;
  readonly categorias: ReadonlyArray<LinhaDaCategoriaAnimal>;
  readonly suplementos: ReadonlyMap<string, LinhaDoSuplementoDoRebanho>;
  readonly pesoDoSacoKg: number;
}): ReadonlyArray<CochoDoLoteDaTelaDeRebanho> {
  const nomes = new Map(categorias.map((categoria) => [categoria.id, categoria.nome]));
  return lote.lote_cocho.flatMap((cocho) => {
    const suplemento = suplementos.get(cocho.suplemento_id);
    if (suplemento === undefined || suplemento.consumo_referencia_g === null) return [];
    const atendidas = cocho.categorias_atendidas.flatMap((id) => {
      const nome = nomes.get(id);
      return nome === undefined ? [] : [nome];
    });
    const cabecas = lote.lote_composicao
      .filter(
        (linha) => linha.categoria_animal !== null && cocho.categorias_atendidas.includes(linha.categoria_animal.id),
      )
      .reduce((total, linha) => total + linha.cabecas, 0);
    const quilosSemana = (cabecas * suplemento.consumo_referencia_g * 7) / 1000;
    return [
      {
        cocho: cocho.cocho?.nome ?? 'Cocho',
        suplemento: suplemento.nome,
        atende: `${atendidas.join(' · ') || '—'} · ${String(cabecas)} cab`,
        alvoGramas: suplemento.consumo_referencia_g,
        sacos: pesoDoSacoKg === 0 ? 0 : Math.ceil(quilosSemana / pesoDoSacoKg),
      },
    ];
  });
}

function indicadoresDoLote({
  lote,
  tabelaDeUa,
  suplementos,
  mortes,
  pesoDoSacoKg,
}: {
  readonly lote: LinhaDoLoteDaPagina;
  readonly tabelaDeUa: ReturnType<typeof montarTabelaDeUa>;
  readonly suplementos: ReadonlyMap<string, LinhaDoSuplementoDoRebanho>;
  readonly mortes: number;
  readonly pesoDoSacoKg: number;
}): DetalheDoLoteDaTelaDeRebanho['indicadores'] {
  const cabecas = totalDeCabecas(lote.lote_composicao);
  const ua = uaDasLinhas(lote.lote_composicao, tabelaDeUa);
  const peso = pesoDasLinhas(lote.lote_composicao);
  const meta = metaDoLote(lote, suplementos);
  const demanda = meta.gramas === null ? 0 : (cabecas * meta.gramas * 7) / 1000;
  return [
    { rotulo: 'Cabeças', valor: String(cabecas), detalhe: resumoDaComposicao(lote.lote_composicao), estimado: 'nao' },
    {
      rotulo: 'Unidades animais',
      valor: `${ua.estimada === 'sim' ? '≈ ' : ''}${String(ua.ua)} UA`,
      detalhe: ua.estimada === 'sim' ? 'estimado pela tabela de categoria' : 'pesagem recente',
      estimado: ua.estimada,
    },
    {
      rotulo: 'Peso médio',
      valor: peso === undefined ? 'sem pesagem' : `${String(Math.round(peso.quilos))} kg`,
      detalhe: peso === undefined ? 'lance uma pesagem' : `pesagem ${formatarDia(peso.dia)}`,
      estimado: 'nao',
    },
    {
      rotulo: 'Demanda de suplemento · 7 dias',
      valor: `${String(Math.round(demanda))} kg`,
      detalhe: pesoDoSacoKg === 0 ? 'sem peso do saco' : `${String(Math.ceil(demanda / pesoDoSacoKg))} sacos`,
      estimado: meta.gramas === null ? 'sim' : 'nao',
    },
    { rotulo: 'Mortes no período', valor: String(mortes), detalhe: 'no livro de eventos', estimado: 'nao' },
  ];
}

function detalheDoLote(contexto: ContextoDoDetalhe, lote: LinhaDoLoteDaPagina): DetalheDoLoteDaTelaDeRebanho {
  const pasto = contexto.pastos.find(({ id }) => id === lote.local_id);
  const eventos = linhasDoLote(contexto.eventos, lote.id, 'loteId');
  const tabela = montarTabelaDeUa(contexto.categorias);
  const suplementos = new Map(contexto.suplementos.map((suplemento) => [suplemento.id, suplemento]));
  const composicao = composicaoParaDetalhe(lote.lote_composicao);
  const naoClassificadas = lote.lote_composicao
    .filter((linha) => linha.categoria_animal === null || linha.categoria_animal.codigo === 'a_revisar')
    .reduce((total, linha) => total + linha.cabecas, 0);
  return {
    loteId: lote.codigo,
    descricao: `Retiro ${pasto?.retiro?.nome ?? '—'} · Pasto ${pasto?.nome ?? 'Curral'} · criado em ${formatarData(lote.criado_em)} · ${String(lote.lote_cocho.length)} cochos`,
    indicadores: indicadoresDoLote({
      lote,
      tabelaDeUa: tabela,
      suplementos,
      mortes: mortesDoLote(eventos),
      pesoDoSacoKg: contexto.pesoDoSacoKg,
    }),
    composicao,
    naoClassificadas,
    aviso:
      naoClassificadas > 0 ? `${String(naoClassificadas)} cabeças sem categoria foram deixadas fora da conta.` : null,
    cochos: cochosDoLote({
      lote,
      categorias: contexto.categorias,
      suplementos,
      pesoDoSacoKg: contexto.pesoDoSacoKg,
    }),
    gmd: gmdDoLote(eventos),
    linhaDoTempo: eventos.slice(0, 8).map((evento) => ({
      quando: mesCurto(evento.dia_fato),
      texto: descricaoDoEvento(evento, contexto.nomes),
      alerta: evento.situacao === 'em_revisao' ? 'sim' : 'nao',
    })),
  };
}

export function mapearDetalhesDosLotes(contexto: ContextoDoDetalhe): DadosDosDetalhesDeLoteDaTelaDeRebanho {
  const ativos = contexto.lotes.filter((lote) => lote.situacao === 'ativo');
  const resultado = mapearDadosDosLotes({
    lotes: contexto.lotes,
    pastos: contexto.pastos,
    categorias: contexto.categorias,
    suplementos: contexto.suplementos,
    eventos: contexto.eventos,
    encerrados: 0,
  });
  return {
    lotes: resultado.lotes,
    detalhes: ativos.map((lote) => detalheDoLote(contexto, lote)),
  };
}

export function categoriaDoLote(lote: LinhaDoLoteDaPagina): string {
  return categoriaDominante(lote.lote_composicao);
}
