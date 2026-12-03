import type { DocumentoDoPadrao } from './tipos.ts';

export type PesoDaNota = {
  readonly id: string;
  readonly rotulo: string;
  readonly percentual: number;
  readonly original: number;
  readonly restricao: string;
};

export type LinhaDeTempo = { readonly rotulo: string; readonly horas: string };

export type SaudeDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly pesos: ReadonlyArray<PesoDaNota>;
  readonly tempos: ReadonlyArray<LinhaDeTempo>;
  readonly capacidades: ReadonlyArray<LinhaDeTempo>;
  readonly previa: {
    readonly notaAntes: number;
    readonly notaDepois: number;
    readonly vermelhoAntes: number;
    readonly vermelhoDepois: number;
    readonly mudamDeFaixa: number;
  };
};

export type ItemDoRoteiro = {
  readonly id: string;
  readonly pergunta: string;
  readonly tipo: string;
  readonly detalheDoTipo: string;
  readonly marca: string;
  readonly situacao: 'normal' | 'novo';
  readonly sugereAcao: 'sim' | 'nao';
  readonly fotoObrigatoria: 'sim' | 'nao';
  readonly recomendacaoLigada: string;
};

export type SecaoDoRoteiro = {
  readonly id: string;
  readonly titulo: string;
  readonly quantidade: number;
  readonly itens: ReadonlyArray<ItemDoRoteiro>;
};

export type RoteiroDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly secoes: ReadonlyArray<SecaoDoRoteiro>;
  readonly tiposDeResposta: ReadonlyArray<string>;
  readonly totalDeItens: number;
};

export type BlocoDoPop =
  | { readonly tipo: 'texto'; readonly texto: string }
  | { readonly tipo: 'passo'; readonly texto: string; readonly foto: string }
  | { readonly tipo: 'atencao'; readonly texto: string };

export type PopDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly codigo: string;
  readonly titulo: string;
  readonly blocos: ReadonlyArray<BlocoDoPop>;
  readonly modulosDoCampo: ReadonlyArray<string>;
  readonly moduloDoCampo: string;
  readonly quemVe: ReadonlyArray<string>;
  readonly midia: string;
  readonly vinculo: string;
};

export type ItemDaLista = {
  readonly id: string;
  readonly nome: string;
  readonly usadaEm: number;
  readonly ativa: 'sim' | 'nao';
};

export type CausasERacasDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly totalDeCausas: number;
  readonly totalDeRacas: number;
  readonly causas: ReadonlyArray<ItemDaLista>;
  readonly racas: ReadonlyArray<ItemDaLista>;
};

export type ArtigoDaTrilha = {
  readonly id: string;
  readonly titulo: string;
  readonly trilha: string;
  readonly publico: string;
  readonly situacao: 'normal' | 'alterado';
};

export type TrilhaDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly artigos: ReadonlyArray<ArtigoDaTrilha>;
  readonly nota: string;
};
