import { useReducer, useCallback } from 'react';
import type { TransferenciaDestino } from '../types';

export type WizardStep = 'origin' | 'destination' | 'review';

interface WizardState {
  currentStep: WizardStep;
  pastureOrigemId: string | null;
  pastureOrigemNome: string;
  retiroOrigemNome: string;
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

type WizardAction =
  | { type: 'SET_ORIGIN'; pastureId: string; pastureNome: string; retiroNome: string }
  | { type: 'SET_TIPO'; tipo: 'total' | 'parcial' }
  | { type: 'SET_QUANTIDADE_TOTAL'; quantidade: number }
  | { type: 'ADD_DESTINO'; destino: TransferenciaDestino }
  | { type: 'REMOVE_DESTINO'; pastureDestinoId: string }
  | { type: 'UPDATE_DESTINO_QUANTIDADE'; pastureDestinoId: string; quantidade: number }
  | { type: 'NEXT_STEP' }
  | { type: 'PREV_STEP' }
  | { type: 'SET_VALIDATION'; step: WizardStep; valid: boolean }
  | { type: 'SET_RETIRO_DESTINO'; retiroId: string | null; retiroNome: string }
  | { type: 'RESET' };

const STEPS_ORDER: WizardStep[] = ['origin', 'destination', 'review'];

function getStepIndex(step: WizardStep): number {
  return STEPS_ORDER.indexOf(step);
}

const initialState: WizardState = {
  currentStep: 'origin',
  pastureOrigemId: null,
  pastureOrigemNome: '',
  retiroOrigemNome: '',
  tipo: 'total',
  quantidadeTotal: 0,
  destinos: [],
  retiroDestinoId: null,
  retiroDestinoNome: '',
  validation: { origin: false, destination: false, review: false },
};

function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case 'SET_ORIGIN':
      return {
        ...state,
        pastureOrigemId: action.pastureId,
        pastureOrigemNome: action.pastureNome,
        retiroOrigemNome: action.retiroNome,
        validation: { ...state.validation, origin: true },
      };
    case 'SET_TIPO':
      return { ...state, tipo: action.tipo };
    case 'SET_QUANTIDADE_TOTAL':
      return { ...state, quantidadeTotal: action.quantidade };
    case 'ADD_DESTINO':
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
      return initialState;
    default:
      return state;
  }
}

export function useTransferWizard() {
  const [state, dispatch] = useReducer(wizardReducer, initialState);

  const setOrigin = useCallback(
    (pastureId: string, pastureNome: string, retiroNome: string) =>
      dispatch({ type: 'SET_ORIGIN', pastureId, pastureNome, retiroNome }),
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
      nextStep,
      prevStep,
      setValidation,
      setRetiroDestino,
      reset,
    },
  };
}
