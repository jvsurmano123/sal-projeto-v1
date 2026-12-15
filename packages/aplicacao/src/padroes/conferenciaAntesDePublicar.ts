import type {
  ConteudoDaSaude,
  ConteudoDoPadraoDocumental,
  ConteudoDoRoteiroDeVisita,
  ConteudoDosAlertas,
  ErroDoPadraoDocumental,
} from '@central/dominio';

type LeituraDoLimite = { readonly padrao: RegExp; readonly minimo: number; readonly maximo: number };

const PERCENTUAL = /(\d+(?:[.,]\d+)?)\s*%/u;
const DIAS = /(\d+)\s*dias?/iu;
const DIA_DO_MES = /dia\s*(\d+)/iu;
const DIAS_MAXIMOS_DO_LIMITE = 3650;
const PERCENTUAL_MINIMO = 0.01;
const NOTA_MAXIMA = 100;
const DIAS_DO_ANO = 365;
const ULTIMO_DIA_DO_FECHAMENTO = 28;
const ULTIMO_DIA_DO_PAN = 31;

const EM_DIAS: LeituraDoLimite = { padrao: DIAS, minimo: 1, maximo: DIAS_MAXIMOS_DO_LIMITE };

const LEITURA_DO_LIMITE = new Map<string, LeituraDoLimite>([
  ['mortalidade', { padrao: PERCENTUAL, minimo: PERCENTUAL_MINIMO, maximo: NOTA_MAXIMA }],
  ['estoque', EM_DIAS],
  ['renovacao', EM_DIAS],
  ['visita-fora-da-frequencia', { ...EM_DIAS, minimo: 0 }],
  ['entrega-relatorio-da-visita', EM_DIAS],
  ['entrega-fechamento', { padrao: DIA_DO_MES, minimo: 1, maximo: ULTIMO_DIA_DO_FECHAMENTO }],
  ['entrega-pan', { padrao: DIA_DO_MES, minimo: 1, maximo: ULTIMO_DIA_DO_PAN }],
]);

export function limiteLegivelPeloMotor(id: string, limite: string): boolean {
  const leitura = LEITURA_DO_LIMITE.get(id);
  if (leitura === undefined) return true;
  const texto = leitura.padrao.exec(limite)?.[1];
  if (texto === undefined) return false;
  const valor = Number(texto.replace(',', '.'));
  return Number.isFinite(valor) && valor >= leitura.minimo && valor <= leitura.maximo;
}

function erroDosAlertas({ itens }: ConteudoDosAlertas): ErroDoPadraoDocumental | null {
  const faltando = [...LEITURA_DO_LIMITE.keys()].find((id) => !itens.some((item) => item.id === id));
  if (faltando !== undefined) return { codigo: 'alerta_do_motor_faltando', id: faltando };
  const ilegivel = itens.find(({ id, limite }) => !limiteLegivelPeloMotor(id, limite));
  return ilegivel === undefined ? null : { codigo: 'limite_ilegivel_pelo_motor', id: ilegivel.id };
}

function erroDoRoteiro({ secoes }: ConteudoDoRoteiroDeVisita): ErroDoPadraoDocumental | null {
  const vazia = secoes.find(({ itens }) => itens.length === 0);
  return vazia === undefined ? null : { codigo: 'secao_do_roteiro_vazia', id: vazia.id };
}

function inteiroAte(valor: number, maximo: number): boolean {
  return Number.isInteger(valor) && valor >= 0 && valor <= maximo;
}

function erroDaSaude({ faixas, parametros }: ConteudoDaSaude): ErroDoPadraoDocumental | null {
  if (faixas !== undefined && ![faixas.verde, faixas.amarelo].every((valor) => inteiroAte(valor, NOTA_MAXIMA))) {
    return { codigo: 'faixas_da_saude_invertidas' };
  }
  if (parametros === undefined) return null;
  const pontos = [parametros.alertaCritico, parametros.alertaDeAtencao, parametros.acaoVencida];
  const dias = [parametros.diasDeLancamentoEmDia, parametros.diasSemLancamentoZeramARotina];
  const validos =
    pontos.every((valor) => inteiroAte(valor, NOTA_MAXIMA)) && dias.every((valor) => inteiroAte(valor, DIAS_DO_ANO));
  return validos ? null : { codigo: 'parametros_da_saude_invalidos' };
}

export function conferirAntesDePublicar(conteudo: ConteudoDoPadraoDocumental): ErroDoPadraoDocumental | null {
  if (conteudo.tipo === 'alertas') return erroDosAlertas(conteudo);
  if (conteudo.tipo === 'saude') return erroDaSaude(conteudo);
  if (conteudo.tipo === 'roteiro_visita') return erroDoRoteiro(conteudo);
  return null;
}
