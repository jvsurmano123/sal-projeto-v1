import {
  CATEGORIAS_ANIMAIS,
  criarCabecas,
  criarMesDoAno,
  criarPesoMedio,
  type CalendarioDasEpocas,
  type EntradaDoPlanoTaticoNoBalanco,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type EntradaPublicadaDoPlanoTatico = {
  readonly dia: string;
  readonly cabecas: number;
  readonly categoria: string | null;
  readonly pesoMedio: number | null;
};

export type LeitorDoPlanoTaticoDoBalanco = (
  fazendaId: string,
  anoDaSafra: number,
) => Promise<Resultado<ReadonlyArray<EntradaPublicadaDoPlanoTatico>, FalhaDeConexao>>;

const INICIO_DO_MES = 5;
const FIM_DO_MES = 7;

function campo(registro: unknown, chave: string): unknown {
  if (typeof registro !== 'object' || registro === null || !(chave in registro)) return undefined;
  const valor: unknown = Reflect.get(registro, chave);
  return valor;
}

export function entradasPublicadasDoPlanoTatico(conteudo: unknown): ReadonlyArray<EntradaPublicadaDoPlanoTatico> {
  const entradas = campo(conteudo, 'entradas');
  if (!Array.isArray(entradas)) return [];
  return entradas.flatMap((registro: unknown) => {
    const dia = campo(registro, 'data');
    const cabecas = campo(registro, 'cabecas');
    const situacao = campo(registro, 'situacao');
    if (typeof dia !== 'string' || typeof cabecas !== 'number' || situacao === 'cancelada') return [];
    const categoria = campo(registro, 'categoria');
    const pesoMedio = campo(registro, 'pesoMedio');
    return [
      {
        dia,
        cabecas,
        categoria: typeof categoria === 'string' ? categoria : null,
        pesoMedio: typeof pesoMedio === 'number' ? pesoMedio : null,
      },
    ];
  });
}

function categoriaDe(informada: string | null): Pick<EntradaDoPlanoTaticoNoBalanco, 'categoria'> {
  const categoria = CATEGORIAS_ANIMAIS.find((conhecida) => conhecida === informada);
  return categoria === undefined ? {} : { categoria };
}

function pesoDe(informado: number | null): Pick<EntradaDoPlanoTaticoNoBalanco, 'pesoMedio'> {
  if (informado === null) return {};
  const peso = criarPesoMedio(informado, 'pesagem');
  return peso.ok ? { pesoMedio: peso.valor } : {};
}

export function entradasDoPlanoTaticoNoBalanco(
  publicadas: ReadonlyArray<EntradaPublicadaDoPlanoTatico>,
  calendario: CalendarioDasEpocas,
): ReadonlyArray<EntradaDoPlanoTaticoNoBalanco> {
  const dias = new Set<string>([
    ...calendario.epocas.aguas.diasDeCalendario,
    ...calendario.epocas.seca.diasDeCalendario,
  ]);
  return publicadas.flatMap((publicada) => {
    const mes = criarMesDoAno(Number(publicada.dia.slice(INICIO_DO_MES, FIM_DO_MES)));
    const cabecas = criarCabecas(publicada.cabecas);
    if (!dias.has(publicada.dia) || !mes.ok || !cabecas.ok) return [];
    return [
      {
        mesDeEntrada: mes.valor,
        cabecas: cabecas.valor,
        ...categoriaDe(publicada.categoria),
        ...pesoDe(publicada.pesoMedio),
      },
    ];
  });
}
