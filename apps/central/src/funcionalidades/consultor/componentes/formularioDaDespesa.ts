import type { CategoriaDaDespesa } from '@central/dominio';
import { partesEmIgualdade } from '@central/dominio';
import { lerDecimal } from '../../comum';
import type {
  ClienteDaDespesa,
  LancamentoDeDespesa,
  ParteDaDespesa,
  TipoDeDespesa,
  VisitaDaDespesa,
} from '../tipos.ts';

export type ParteDoFormulario = {
  readonly clienteId: string;
  readonly cliente: string;
  readonly valor: string;
  readonly repassar: boolean;
};

export type Formulario = {
  readonly tipo: TipoDeDespesa;
  readonly visita: string;
  readonly dia: string;
  readonly detalhe: string;
  readonly valor: string;
  readonly km: string;
  readonly valorPorKm: string;
  readonly motivoDoAjuste: string;
  readonly semComprovante: boolean;
  readonly motivoSemComprovante: string;
  readonly absorver: boolean;
  readonly partes: ReadonlyArray<ParteDoFormulario>;
};

export type DespesaDoFormulario = {
  readonly categoria: CategoriaDaDespesa;
  readonly visitaId: string | null;
  readonly dia: string;
  readonly diaIso: string;
  readonly detalhe: string;
  readonly km: number | null;
  readonly valor: number | null;
  readonly valorPorKm: number | null;
  readonly motivoDoAjuste: string | null;
  readonly foto: string | null;
  readonly fotoRef: string | null;
  readonly semComprovante: boolean;
  readonly motivoSemComprovante: string | null;
  readonly repassar: boolean;
  readonly partes: ReadonlyArray<Omit<ParteDaDespesa, 'id'>>;
};

export const CATEGORIA_DO_TIPO: Readonly<Record<TipoDeDespesa, CategoriaDaDespesa>> = {
  'Km (odômetro)': 'km',
  Pedágio: 'pedagio',
  Hospedagem: 'hospedagem',
  Alimentação: 'alimentacao',
  Outra: 'outra',
};

export const TIPOS: ReadonlyArray<{ readonly valor: TipoDeDespesa; readonly rotulo: string }> = [
  { valor: 'Pedágio', rotulo: 'Pedágio' },
  { valor: 'Hospedagem', rotulo: 'Hospedagem' },
  { valor: 'Alimentação', rotulo: 'Alimentação' },
  { valor: 'Outra', rotulo: 'Outra' },
  { valor: 'Km (odômetro)', rotulo: 'Km (odômetro)' },
];

export const KM = 'Km (odômetro)' as const;

const CASAS_DO_CENTAVO = 100;
const DOIS_DIGITOS = 2;

export function formularioInicial(valorPorKm: number | null): Formulario {
  return {
    tipo: 'Pedágio',
    visita: '',
    dia: '',
    detalhe: '',
    valor: '',
    km: '',
    valorPorKm: valorPorKm === null ? '' : valorPorKm.toFixed(DOIS_DIGITOS).replace('.', ','),
    motivoDoAjuste: '',
    semComprovante: false,
    motivoSemComprovante: '',
    absorver: false,
    partes: [],
  };
}

function textoDoDecimal(valor: number | null): string {
  return valor === null ? '' : valor.toFixed(DOIS_DIGITOS).replace('.', ',');
}

export function formularioDoLancamento(lancamento: LancamentoDeDespesa, valorPorKm: number | null): Formulario {
  const km = lancamento.categoria === 'km';
  return {
    tipo: lancamento.tipo,
    visita: lancamento.visitaId ?? '',
    dia: diaCurto(lancamento.diaIso),
    detalhe: lancamento.detalhe,
    valor: km ? '' : textoDoDecimal(lancamento.valor),
    km: km ? String(lancamento.km).replace('.', ',') : '',
    valorPorKm: textoDoDecimal(lancamento.valorPorKm ?? valorPorKm),
    motivoDoAjuste: lancamento.motivoDoAjuste ?? '',
    semComprovante: lancamento.semComprovante,
    motivoSemComprovante: lancamento.motivoSemComprovante ?? '',
    absorver: !lancamento.repassar,
    partes: lancamento.partes.map(({ clienteId, cliente, valor, repassar }) => ({
      clienteId,
      cliente,
      valor: textoDoDecimal(valor),
      repassar,
    })),
  };
}

export function centavos(valor: number): number {
  return Math.round(valor * CASAS_DO_CENTAVO) / CASAS_DO_CENTAVO;
}

export function numero(texto: string): number | null {
  const lido = lerDecimal(texto);
  return lido === null ? null : centavos(lido);
}

export function diaIsoDe(texto: string, hoje: string): string | null {
  const partes = /^(\d{1,2})\/(\d{1,2})$/.exec(texto.trim());
  if (partes === null) return null;
  const [, dia = '', mes = ''] = partes;
  const iso = `${hoje.slice(0, 4)}-${mes.padStart(DOIS_DIGITOS, '0')}-${dia.padStart(DOIS_DIGITOS, '0')}`;
  return Number.isNaN(Date.parse(`${iso}T12:00:00Z`)) ? null : iso;
}

export function diaCurto(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function tipoEscolhido(texto: string): TipoDeDespesa {
  return TIPOS.find(({ valor }) => valor === texto)?.valor ?? 'Pedágio';
}

export function visitasDoDia(visitas: ReadonlyArray<VisitaDaDespesa>, diaIso: string | null) {
  return diaIso === null ? [] : visitas.filter((visita) => visita.dia === diaIso);
}

export function clientesDoDia(
  visitas: ReadonlyArray<VisitaDaDespesa>,
  diaIso: string | null,
): ReadonlyArray<ClienteDaDespesa> {
  return visitasDoDia(visitas, diaIso)
    .flatMap((visita) => (visita.clienteId === null ? [] : [{ id: visita.clienteId, nome: visita.cliente }]))
    .filter((cliente, indice, lista) => lista.findIndex((outro) => outro.id === cliente.id) === indice);
}

export function somaDasPartes(partes: ReadonlyArray<ParteDoFormulario>): number {
  return centavos(partes.reduce((soma, parte) => soma + (numero(parte.valor) ?? 0), 0));
}

export type ValoresDoFormulario = {
  readonly valorDoKm: number | null;
  readonly valorPorKm: number | null;
  readonly valor: number | null;
};

export function valorDoFormulario(formulario: Formulario): ValoresDoFormulario {
  const valorDoKm = numero(formulario.km);
  const valorPorKm = numero(formulario.valorPorKm);
  if (formulario.tipo !== KM) return { valorDoKm, valorPorKm, valor: numero(formulario.valor) };
  if (valorDoKm === null || valorPorKm === null) return { valorDoKm, valorPorKm, valor: null };
  return { valorDoKm, valorPorKm, valor: centavos(valorDoKm * valorPorKm) };
}

export function partesSugeridas(
  valor: number | null,
  clientes: ReadonlyArray<ClienteDaDespesa>,
): ReadonlyArray<ParteDoFormulario> {
  if (valor === null) return [];
  return partesEmIgualdade(
    valor,
    clientes.map(({ id }) => id),
  ).map((parte) => ({
    clienteId: parte.clienteId,
    cliente: clientes.find(({ id }) => id === parte.clienteId)?.nome ?? 'cliente',
    valor: parte.valor.toFixed(DOIS_DIGITOS).replace('.', ','),
    repassar: parte.repassar,
  }));
}

export function parteNova(
  cliente: ClienteDaDespesa,
  partes: ReadonlyArray<ParteDoFormulario>,
  valor: number,
): ParteDoFormulario {
  const restante = centavos(valor - somaDasPartes(partes));
  return {
    clienteId: cliente.id,
    cliente: cliente.nome,
    valor: (restante > 0 ? restante : 0).toFixed(DOIS_DIGITOS).replace('.', ','),
    repassar: true,
  };
}
