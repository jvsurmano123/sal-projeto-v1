import type { VisitaNoAparelho } from '@central/dominio';
import { useEffect } from 'react';
import { useChavesDosRascunhos, useGuardaDeRascunhos } from '../../dados/rascunhosDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { decisaoGuardada, usePreparo } from './preparoNoCelular.ts';
import { useRoteiroDaVisita } from './roteiroNoCelular.ts';

const PARTES = ['resposta', 'foto', 'acao'] as const;

export type ParteDoItem = (typeof PARTES)[number];

const NOME_DA_PARTE: Readonly<Record<ParteDoItem, string>> = {
  resposta: 'resposta',
  foto: 'foto',
  acao: 'ação começada',
};

export const chaveDaVisita = (visitaId: string) => `visita:${visitaId}:`;
export const chaveDosItens = (visitaId: string) => `${chaveDaVisita(visitaId)}item:`;
export const chaveDoItem = (visitaId: string, itemId: string) =>
  `${chaveDosItens(visitaId)}${encodeURIComponent(itemId)}:`;
export const chaveDaParte = (visitaId: string, itemId: string, parte: ParteDoItem) =>
  `${chaveDoItem(visitaId, itemId)}${parte}`;
export const chaveDaObservacao = (visitaId: string) => `${chaveDaVisita(visitaId)}observacao`;
export const chaveDoKm = (visitaId: string) => `${chaveDaVisita(visitaId)}km`;
export const chaveDoPainel = (visitaId: string) => `${chaveDaVisita(visitaId)}painel`;
export const chaveDaReabertura = (acaoId: string) => `reabrir:${acaoId}`;

const chaveDasChegadas = (fazendaId: string) => `chegada:${fazendaId}:`;

export type ChegadaPorFazer = { readonly fazendaId: string; readonly dia: string; readonly agendaId: string | null };

export const chaveDaChegada = ({ fazendaId, dia, agendaId }: ChegadaPorFazer) =>
  `${chaveDasChegadas(fazendaId)}${dia}:${agendaId ?? 'avulsa'}:`;

export type NaoSalvo = {
  readonly titulo: string;
  readonly falta: string;
  readonly abrir: string | null;
  readonly inicioDaChave: string;
};

function partesNaoSalvas(chaves: ReadonlyArray<string>, visitaId: string, itemId: string): ReadonlyArray<ParteDoItem> {
  return PARTES.filter((parte) => chaves.includes(chaveDaParte(visitaId, itemId, parte)));
}

function textoDoQueFalta(partes: ReadonlyArray<ParteDoItem>): string {
  return `Falta salvar: ${partes.map((parte) => NOME_DA_PARTE[parte]).join(', ')}`;
}

export function useFaltaSalvarNoItem(visitaId: string, itemId: string): string | null {
  const partes = partesNaoSalvas(useChavesDosRascunhos(), visitaId, itemId);
  return partes.length === 0 ? null : textoDoQueFalta(partes);
}

function itensComRascunho(chaves: ReadonlyArray<string>, visitaId: string): ReadonlyArray<string> {
  const inicio = chaveDosItens(visitaId);
  const doItem = chaves
    .filter((chave) => chave.startsWith(inicio))
    .map((chave) => decodeURIComponent(chave.slice(inicio.length).split(':')[0] ?? ''));
  return [...new Set(doItem)];
}

export function useReaberturasNaoSalvas(): ReadonlyArray<NaoSalvo> {
  const chaves = useChavesDosRascunhos();
  const { campo } = useFazendaNoCampo();
  return (usePreparo()?.acoes ?? [])
    .filter(({ id, situacao }) => situacao === 'feita' && chaves.includes(chaveDaReabertura(id)))
    .filter(({ id }) => decisaoGuardada(campo.fila, id) === null)
    .map(({ id, titulo }) => ({
      titulo,
      falta: 'Falta salvar: motivo para reabrir',
      abrir: 'parte=preparo',
      inicioDaChave: chaveDaReabertura(id),
    }));
}

export function useNaoSalvos(visita: VisitaNoAparelho): ReadonlyArray<NaoSalvo> {
  const { visitaId } = visita;
  const chaves = useChavesDosRascunhos();
  const { roteiro } = useRoteiroDaVisita(visita);
  const reaberturas = useReaberturasNaoSalvas();
  const perguntas = roteiro.tipo === 'pronto' ? roteiro.itens : [];
  const itens = itensComRascunho(chaves, visitaId).map((itemId) => ({
    titulo: perguntas.find(({ id }) => id === itemId)?.pergunta ?? 'Item do roteiro',
    falta: textoDoQueFalta(partesNaoSalvas(chaves, visitaId, itemId)),
    abrir: `item=${encodeURIComponent(itemId)}`,
    inicioDaChave: chaveDoItem(visitaId, itemId),
  }));
  const observacao = {
    titulo: 'Observação da visita',
    falta: 'Falta salvar: observação',
    abrir: 'parte=observacao',
    inicioDaChave: chaveDaObservacao(visitaId),
  };
  return [...itens, ...(chaves.includes(observacao.inicioDaChave) ? [observacao] : []), ...reaberturas];
}

export function painelNaoSalvo(visitaId: string): NaoSalvo {
  return {
    titulo: 'Foto do painel',
    falta: 'Escreva o km final para salvar a foto, ou descarte.',
    abrir: null,
    inicioDaChave: chaveDoPainel(visitaId),
  };
}

export function useApagarChegadasAntigas(fazendaId: string, hoje: string): void {
  const guarda = useGuardaDeRascunhos();
  useEffect(() => {
    const inicio = chaveDasChegadas(fazendaId);
    for (const chave of guarda.chaves())
      if (chave.startsWith(inicio) && !chave.startsWith(`${inicio}${hoje}:`)) guarda.escrever(chave, null);
  }, [guarda, fazendaId, hoje]);
}

export function useDescartarRascunhos(): (inicioDaChave: string) => void {
  return useGuardaDeRascunhos().limpar;
}
