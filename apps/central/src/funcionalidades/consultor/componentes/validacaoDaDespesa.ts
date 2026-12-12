import type { VisitaDaDespesa } from '../tipos.ts';
import {
  CATEGORIA_DO_TIPO,
  KM,
  numero,
  somaDasPartes,
  valorDoFormulario,
  type DespesaDoFormulario,
  type Formulario,
} from './formularioDaDespesa.ts';

export type ErrosDoFormulario = {
  readonly dia?: string | undefined;
  readonly valor?: string | undefined;
  readonly km?: string | undefined;
  readonly valorPorKm?: string | undefined;
  readonly ajuste?: string | undefined;
  readonly comprovante?: string | undefined;
  readonly recibo?: string | undefined;
  readonly rateio?: string | undefined;
  readonly parte?: string | undefined;
};

export type EntradaDaDespesa = {
  readonly formulario: Formulario;
  readonly foto: string | null;
  readonly fotoRef: string | null;
  readonly padraoPorKm: number | null;
  readonly diaIso: string | null;
};

const TOLERANCIA_DO_RATEIO = 0.005;

function errosDoKm(entrada: EntradaDaDespesa, valores: ReturnType<typeof valorDoFormulario>): ErrosDoFormulario {
  const ajustou =
    valores.valorPorKm !== null && entrada.padraoPorKm !== null && valores.valorPorKm !== entrada.padraoPorKm;
  return {
    km: valores.valorDoKm === null || valores.valorDoKm <= 0 ? 'Informe os km rodados.' : undefined,
    valorPorKm:
      valores.valorPorKm === null || valores.valorPorKm <= 0
        ? 'Sem km padrão publicado. Peça à diretoria técnica para publicar.'
        : undefined,
    ajuste:
      ajustou && entrada.formulario.motivoDoAjuste.trim() === '' ? 'Explique por que o valor por km mudou.' : undefined,
  };
}

function errosDoComprovante(entrada: EntradaDaDespesa): ErrosDoFormulario {
  const { formulario } = entrada;
  if (temFoto(entrada)) return {};
  if (!formulario.semComprovante) return { recibo: 'Anexe a foto do recibo ou marque "sem comprovante".' };
  return formulario.motivoSemComprovante.trim() === '' ? { comprovante: 'Explique por que não há comprovante.' } : {};
}

function errosDoRateio(formulario: Formulario, valor: number | null): ErrosDoFormulario {
  if (formulario.partes.length === 0) return {};
  const fecha = valor !== null && Math.abs(somaDasPartes(formulario.partes) - valor) < TOLERANCIA_DO_RATEIO;
  const algumaVazia = formulario.partes.some((parte) => (numero(parte.valor) ?? 0) <= 0);
  return {
    rateio: fecha ? undefined : 'As partes precisam somar o valor da despesa.',
    parte: algumaVazia ? 'Cada parte precisa de um valor maior que zero.' : undefined,
  };
}

function temFoto(entrada: EntradaDaDespesa): boolean {
  return entrada.foto !== null || entrada.fotoRef !== null;
}

export function errosDaDespesa(entrada: EntradaDaDespesa): ErrosDoFormulario {
  const valores = valorDoFormulario(entrada.formulario);
  const dia = entrada.diaIso === null ? 'Informe o dia como dd/mm.' : undefined;
  if (entrada.formulario.tipo === KM) return { dia, ...errosDoKm(entrada, valores) };
  return {
    dia,
    valor: valores.valor === null || valores.valor <= 0 ? 'Informe um valor maior que zero.' : undefined,
    ...errosDoComprovante(entrada),
    ...errosDoRateio(entrada.formulario, valores.valor),
  };
}

function kmPodeSalvar(entrada: EntradaDaDespesa, valores: ReturnType<typeof valorDoFormulario>): boolean {
  const { valorDoKm, valorPorKm } = valores;
  if (valorDoKm === null || valorDoKm <= 0 || valorPorKm === null || valorPorKm <= 0) return false;
  const ajustou = entrada.padraoPorKm !== null && valorPorKm !== entrada.padraoPorKm;
  return !ajustou || entrada.formulario.motivoDoAjuste.trim() !== '';
}

function rateioPodeSalvar(formulario: Formulario, valor: number | null): boolean {
  if (formulario.partes.length === 0) return true;
  if (valor === null) return false;
  if (Math.abs(somaDasPartes(formulario.partes) - valor) >= TOLERANCIA_DO_RATEIO) return false;
  return formulario.partes.every((parte) => (numero(parte.valor) ?? 0) > 0);
}

export function podeSalvarDespesa(entrada: EntradaDaDespesa): boolean {
  const valores = valorDoFormulario(entrada.formulario);
  if (entrada.formulario.tipo === KM) return kmPodeSalvar(entrada, valores);
  if (entrada.diaIso === null) return false;
  if (valores.valor === null || valores.valor <= 0) return false;
  if (!temFoto(entrada) && !entrada.formulario.semComprovante) return false;
  if (entrada.formulario.semComprovante && entrada.formulario.motivoSemComprovante.trim() === '') return false;
  return rateioPodeSalvar(entrada.formulario, valores.valor);
}

function partesDaDespesa(formulario: Formulario): DespesaDoFormulario['partes'] {
  return formulario.partes.map((parte) => ({
    clienteId: parte.clienteId,
    cliente: parte.cliente,
    valor: numero(parte.valor) ?? 0,
    repassar: parte.repassar,
  }));
}

function despesaDoKm(
  entrada: EntradaDaDespesa & { readonly visita: VisitaDaDespesa | undefined; readonly diaIso: string },
): DespesaDoFormulario {
  const { formulario, visita } = entrada;
  const valores = valorDoFormulario(formulario);
  return {
    categoria: CATEGORIA_DO_TIPO[formulario.tipo],
    visitaId: visita?.id ?? null,
    dia: formulario.dia.trim(),
    diaIso: entrada.diaIso,
    detalhe: formulario.detalhe.trim(),
    km: valores.valorDoKm,
    valor: null,
    valorPorKm: valores.valorPorKm,
    motivoDoAjuste: formulario.motivoDoAjuste.trim() === '' ? null : formulario.motivoDoAjuste.trim(),
    foto: null,
    fotoRef: visita?.fotoCaminho ?? null,
    semComprovante: false,
    motivoSemComprovante: null,
    repassar: !formulario.absorver,
    partes: [],
  };
}

function despesaComum(
  entrada: EntradaDaDespesa & { readonly visita: VisitaDaDespesa | undefined; readonly diaIso: string },
): DespesaDoFormulario {
  const { formulario, foto, visita } = entrada;
  return {
    categoria: CATEGORIA_DO_TIPO[formulario.tipo],
    visitaId: visita?.id ?? null,
    dia: formulario.dia.trim(),
    diaIso: entrada.diaIso,
    detalhe: formulario.detalhe.trim(),
    km: null,
    valor: valorDoFormulario(formulario).valor,
    valorPorKm: null,
    motivoDoAjuste: null,
    foto,
    fotoRef: formulario.semComprovante ? null : entrada.fotoRef,
    semComprovante: formulario.semComprovante,
    motivoSemComprovante: formulario.semComprovante ? formulario.motivoSemComprovante.trim() : null,
    repassar: formulario.partes.length > 0 || !formulario.absorver,
    partes: partesDaDespesa(formulario),
  };
}

export function despesaDoFormulario(
  entrada: EntradaDaDespesa & { readonly visita: VisitaDaDespesa | undefined; readonly diaIso: string },
): DespesaDoFormulario {
  return entrada.formulario.tipo === KM ? despesaDoKm(entrada) : despesaComum(entrada);
}
