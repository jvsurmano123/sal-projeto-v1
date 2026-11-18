import { useReducer, useCallback } from 'react';
import type { TransferenciaDestino } from '../types';

export type WizardStep = 'origin' | 'destination' | 'review';

export interface WizardState {
  currentStep: WizardStep;
  pastureOrigemId: string | null;
  pastureOrigemNome: string;
  retiroOrigemNome: string;
  /** Lote ativo do pasto de origem (enviado como `p_lote_origem_id`). */
  loteOrigemId: string | null;
  /** Nome do lote de origem; é o padrão do nome do lote em destino vazio. */
  loteOrigemNome: string;
  tipo: 'total' | 'parcial';
  quantidadeTotal: number;
  destinos: TransferenciaDestino[];
  retiroDestinoId: string | null;
  retiroDestinoNome: string;
  validation: {
    origin: boolean;
    destination: boolean;
    review: boolean;
  };
}

export type WizardAction =
  | {
      type: 'SET_ORIGIN';
      pastureId: string;
      pastureNome: string;
      retiroNome: string;
      loteId?: string | null;
      loteNome?: string;
    }
  | { type: 'SET_TIPO'; tipo: 'total' | 'parcial' }
  | { type: 'SET_QUANTIDADE_TOTAL'; quantidade: number }
  | { type: 'ADD_DESTINO'; destino: TransferenciaDestino }
  | { type: 'REMOVE_DESTINO'; pastureDestinoId: string }
  | { type: 'UPDATE_DESTINO_QUANTIDADE'; pastureDestinoId: string; quantidade: number }
  | { type: 'UPDATE_DESTINO_NOME_LOTE'; pastureDestinoId: string; nomeLote: string }
  | { type: 'NEXT_STEP' }
  | { type: 'PREV_STEP' }
  | { type: 'SET_VALIDATION'; step: WizardStep; valid: boolean }
  | { type: 'SET_RETIRO_DESTINO'; retiroId: string | null; retiroNome: string }
  | { type: 'RESET' };

const STEPS_ORDER: WizardStep[] = ['origin', 'destination', 'review'];

function getStepIndex(step: WizardStep): number {
  return STEPS_ORDER.indexOf(step);
}

export function mensagemDestinosExcedentes(n: number): string {
  return `Você tem ${n} destinos. Deixe só um para transferir tudo, ou volte para 'Dividir o lote'.`;
}

/** Etapa de destino: sem destino, ou 'total' com mais de um destino, bloqueia "Revisar". */
export function destinoBloqueiaAvanco(
  state: Pick<WizardState, 'destinos' | 'tipo' | 'retiroDestinoId'>,
): boolean {
  return (
    (state.destinos.length === 0 && !state.retiroDestinoId) ||
    (state.tipo === 'total' && state.destinos.length > 1)
  );
}

export const initialWizardState: WizardState = {
  currentStep: 'origin',
  pastureOrigemId: null,
  pastureOrigemNome: '',
  retiroOrigemNome: '',
  loteOrigemId: null,
  loteOrigemNome: '',
  tipo: 'total',
  quantidadeTotal: 0,
  destinos: [],
  retiroDestinoId: null,
  retiroDestinoNome: '',
  validation: { origin: false, destination: false, review: false },
};

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case 'SET_ORIGIN': {
      const mudouOrigem = state.pastureOrigemId !== action.pastureId;
      return {
        ...state,
        pastureOrigemId: action.pastureId,
        pastureOrigemNome: action.pastureNome,
        retiroOrigemNome: action.retiroNome,
        loteOrigemId: action.loteId ?? null,
        loteOrigemNome: action.loteNome ?? '',
        // Trocar a origem invalida os destinos escolhidos (o novo pasto de origem
        // poderia estar entre eles, e as quantidades eram do lote anterior).
        ...(mudouOrigem
          ? {
              destinos: [],
              quantidadeTotal: 0,
              retiroDestinoId: null,
              retiroDestinoNome: '',
            }
          : {}),
        validation: {
          ...state.validation,
          origin: true,
          ...(mudouOrigem ? { destination: false, review: false } : {}),
        },
      };
    }
    case 'SET_TIPO': {
      if (action.tipo === 'total' && state.destinos.length > 1) {
        // "Transferir tudo" aceita um único destino: mantém o primeiro, que
        // recebe todos os animais (nunca deixa a área de destino sem controles).
        const [primeiro] = state.destinos;
        return {
          ...state,
          tipo: 'total',
          destinos: [
            {
              ...primeiro,
              quantidade: state.quantidadeTotal > 0 ? state.quantidadeTotal : primeiro.quantidade,
            },
          ],
        };
      }
      return { ...state, tipo: action.tipo };
    }
    case 'SET_QUANTIDADE_TOTAL':
      return { ...state, quantidadeTotal: action.quantidade };
    case 'ADD_DESTINO': {
      // Prevent duplicate destinations
      const exists = state.destinos.some(
        (d) => d.pasture_destino_id === action.destino.pasture_destino_id
      );
      if (exists) {
        return state;
      }
      return {
        ...state,
        destinos: [...state.destinos, action.destino],
      };
    }
    case 'REMOVE_DESTINO':
      return {
        ...state,
        destinos: state.destinos.filter(
          (d) => d.pasture_destino_id !== action.pastureDestinoId
        ),
      };
    case 'UPDATE_DESTINO_QUANTIDADE':
      return {
        ...state,
        destinos: state.destinos.map((d) =>
          d.pasture_destino_id === action.pastureDestinoId
            ? { ...d, quantidade: action.quantidade }
            : d
        ),
      };
    case 'UPDATE_DESTINO_NOME_LOTE':
      return {
        ...state,
        destinos: state.destinos.map((d) =>
          d.pasture_destino_id === action.pastureDestinoId
            ? { ...d, nome_lote: action.nomeLote }
            : d
        ),
      };
    case 'NEXT_STEP': {
      const currentIndex = getStepIndex(state.currentStep);
      if (currentIndex < STEPS_ORDER.length - 1) {
        return {
          ...state,
          currentStep: STEPS_ORDER[currentIndex + 1],
        };
      }
      return state;
    }
    case 'PREV_STEP': {
      const currentIndex = getStepIndex(state.currentStep);
      if (currentIndex > 0) {
        return {
          ...state,
          currentStep: STEPS_ORDER[currentIndex - 1],
        };
      }
      return state;
    }
    case 'SET_VALIDATION':
      return {
        ...state,
        validation: { ...state.validation, [action.step]: action.valid },
      };
    case 'SET_RETIRO_DESTINO':
      return {
        ...state,
        retiroDestinoId: action.retiroId,
        retiroDestinoNome: action.retiroNome,
        // Reset destinations when choosing a retreat (since they exclude each other)
        destinos: action.retiroId ? [] : state.destinos,
      };
    case 'RESET':
      return initialWizardState;
    default:
      return state;
  }
}

export function useTransferWizard() {
  const [state, dispatch] = useReducer(wizardReducer, initialWizardState);

  const setOrigin = useCallback(
    (
      pastureId: string,
      pastureNome: string,
      retiroNome: string,
      lote?: { id: string | null; nome: string }
    ) =>
      dispatch({
        type: 'SET_ORIGIN',
        pastureId,
        pastureNome,
        retiroNome,
        loteId: lote?.id ?? null,
        loteNome: lote?.nome ?? '',
      }),
    []
  );

  const setTipo = useCallback(
    (tipo: 'total' | 'parcial') => dispatch({ type: 'SET_TIPO', tipo }),
    []
  );

  const setQuantidadeTotal = useCallback(
    (quantidade: number) =>
      dispatch({ type: 'SET_QUANTIDADE_TOTAL', quantidade }),
    []
  );

  const addDestino = useCallback(
    (destino: TransferenciaDestino) =>
      dispatch({ type: 'ADD_DESTINO', destino }),
    []
  );

  const removeDestino = useCallback(
    (pastureDestinoId: string) =>
      dispatch({ type: 'REMOVE_DESTINO', pastureDestinoId }),
    []
  );

  const updateDestinoQuantidade = useCallback(
    (pastureDestinoId: string, quantidade: number) =>
      dispatch({
        type: 'UPDATE_DESTINO_QUANTIDADE',
        pastureDestinoId,
        quantidade,
      }),
    []
  );

  const updateDestinoNomeLote = useCallback(
    (pastureDestinoId: string, nomeLote: string) =>
      dispatch({ type: 'UPDATE_DESTINO_NOME_LOTE', pastureDestinoId, nomeLote }),
    []
  );

  const nextStep = useCallback(() => dispatch({ type: 'NEXT_STEP' }), []);
  const prevStep = useCallback(() => dispatch({ type: 'PREV_STEP' }), []);

  const setValidation = useCallback(
    (step: WizardStep, valid: boolean) =>
      dispatch({ type: 'SET_VALIDATION', step, valid }),
    []
  );

  const setRetiroDestino = useCallback(
    (retiroId: string | null, retiroNome: string) =>
      dispatch({ type: 'SET_RETIRO_DESTINO', retiroId, retiroNome }),
    []
  );

  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);

  const currentStepIndex = getStepIndex(state.currentStep);
  const canGoNext = state.validation[state.currentStep];
  const canGoPrev = currentStepIndex > 0;

  return {
    state,
    currentStep: state.currentStep,
    currentStepIndex,
    canGoNext,
    canGoPrev,
    actions: {
      setOrigin,
      setTipo,
      setQuantidadeTotal,
      addDestino,
      removeDestino,
      updateDestinoQuantidade,
      updateDestinoNomeLote,
      nextStep,
      prevStep,
      setValidation,
      setRetiroDestino,
      reset,
    },
  };
}
