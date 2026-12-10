import {
  COMPONENTES_DA_SAUDE,
  FAIXAS_INICIAIS_DA_SAUDE,
  PARAMETROS_INICIAIS_DA_SAUDE,
  PESOS_INICIAIS_DA_SAUDE,
  type ComponenteDaSaude,
  type FaixasDaSaude,
  type ParametrosDaSaude,
  type PesosDaSaude,
} from './saude.ts';

export type PadraoDaSaude = {
  readonly pesos: PesosDaSaude;
  readonly faixas: FaixasDaSaude;
  readonly parametros: ParametrosDaSaude;
};

export const PADRAO_DA_SAUDE_INICIAL: PadraoDaSaude = {
  pesos: PESOS_INICIAIS_DA_SAUDE,
  faixas: FAIXAS_INICIAIS_DA_SAUDE,
  parametros: PARAMETROS_INICIAIS_DA_SAUDE,
};

const TOTAL_DOS_PESOS = 100;

type Registro = Readonly<Record<string, unknown>>;

function ehRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? valor : null;
}

function numeroOu(valor: unknown, padrao: number): number {
  const lido = numero(valor);
  return lido === null ? padrao : lido;
}

function ehComponente(valor: unknown): valor is ComponenteDaSaude {
  return typeof valor === 'string' && COMPONENTES_DA_SAUDE.some((componente) => componente === valor);
}

function pesoDoItem(valor: unknown): readonly [ComponenteDaSaude, number] | null {
  if (!ehRegistro(valor)) return null;
  const id = valor['id'];
  const percentual = numero(valor['percentual']);
  if (!ehComponente(id) || percentual === null || percentual > TOTAL_DOS_PESOS) return null;
  return [id, percentual] as const;
}

function pesosDoConteudo(valor: unknown): PesosDaSaude | null {
  if (!Array.isArray(valor)) return null;
  const lista = valor.map(pesoDoItem).filter((item): item is readonly [ComponenteDaSaude, number] => item !== null);
  const soma = lista.reduce((total, [, percentual]) => total + percentual, 0);
  const distintos = new Set(lista.map(([componente]) => componente)).size;
  if (soma !== TOTAL_DOS_PESOS || distintos !== COMPONENTES_DA_SAUDE.length) return null;
  const de = (componente: ComponenteDaSaude) => lista.find(([id]) => id === componente)?.[1] ?? 0;
  return {
    resultados: de('resultados'),
    alertas: de('alertas'),
    rotina: de('rotina'),
    satisfacao: de('satisfacao'),
  };
}

function faixasDoConteudo(valor: unknown): FaixasDaSaude {
  if (!ehRegistro(valor)) return FAIXAS_INICIAIS_DA_SAUDE;
  const verde = numero(valor['verde']);
  const amarelo = numero(valor['amarelo']);
  if (verde === null || amarelo === null || verde <= amarelo || verde > TOTAL_DOS_PESOS) {
    return FAIXAS_INICIAIS_DA_SAUDE;
  }
  return { verde, amarelo };
}

function parametrosDoConteudo(valor: unknown): ParametrosDaSaude {
  if (!ehRegistro(valor)) return PARAMETROS_INICIAIS_DA_SAUDE;
  const parametros: ParametrosDaSaude = {
    alertaCritico: numeroOu(valor['alertaCritico'], PARAMETROS_INICIAIS_DA_SAUDE.alertaCritico),
    alertaDeAtencao: numeroOu(valor['alertaDeAtencao'], PARAMETROS_INICIAIS_DA_SAUDE.alertaDeAtencao),
    diasDeLancamentoEmDia: numeroOu(valor['diasDeLancamentoEmDia'], PARAMETROS_INICIAIS_DA_SAUDE.diasDeLancamentoEmDia),
    diasSemLancamentoZeramARotina: numeroOu(
      valor['diasSemLancamentoZeramARotina'],
      PARAMETROS_INICIAIS_DA_SAUDE.diasSemLancamentoZeramARotina,
    ),
    acaoVencida: numeroOu(valor['acaoVencida'], PARAMETROS_INICIAIS_DA_SAUDE.acaoVencida),
  };
  return parametros.diasDeLancamentoEmDia < parametros.diasSemLancamentoZeramARotina
    ? parametros
    : PARAMETROS_INICIAIS_DA_SAUDE;
}

export function padraoDaSaudeDeConteudo(conteudo: unknown): PadraoDaSaude | null {
  if (!ehRegistro(conteudo) || conteudo['tipo'] !== 'saude') return null;
  const pesos = pesosDoConteudo(conteudo['pesos']);
  if (pesos === null) return null;
  return {
    pesos,
    faixas: faixasDoConteudo(conteudo['faixas']),
    parametros: parametrosDoConteudo(conteudo['parametros']),
  };
}
