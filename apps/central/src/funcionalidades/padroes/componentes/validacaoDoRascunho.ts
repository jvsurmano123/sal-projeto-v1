import {
  criarParametrosDeManejo,
  criarTamanhoMaximoDeLote,
  validarCurvaDeGanho,
  type ClasseDeTamanhoDeLote,
  type ErroDeCurvaDeGanho,
  type PadraoDeManejoInformado,
} from '@central/dominio';
import { emPercentual, formatarNumero, nomeDoGrupo } from './formatos.ts';

export type InvalidosDoRascunho = {
  readonly campoDoParametro: string | undefined;
  readonly faixas: 'invalidas' | 'validas';
  readonly classe: ClasseDeTamanhoDeLote | undefined;
  readonly curvas: ReadonlyMap<string, ErroDeCurvaDeGanho>;
};

export const MENSAGEM_DO_PARAMETRO = 'Informe um valor maior que zero.';

export const MENSAGEM_DAS_FAIXAS = '"Atenção até" precisa ser maior que "Na meta até".';

export const MENSAGEM_DA_CLASSE = 'Informe um número inteiro de cabeças maior que zero.';

function curvasInvalidas(padrao: PadraoDeManejoInformado) {
  return new Map(
    padrao.curvasDeGanho.flatMap(({ grupo, curva }) => {
      const validada = validarCurvaDeGanho(curva);
      return validada.ok ? [] : [[grupo, validada.erro] as const];
    }),
  );
}

export function invalidosDoRascunho(padrao: PadraoDeManejoInformado): InvalidosDoRascunho {
  const parametros = criarParametrosDeManejo(padrao.parametros);
  const tamanho = criarTamanhoMaximoDeLote(padrao.tamanhoMaximoDeLote);
  const erroDosParametros = parametros.ok ? undefined : parametros.erro;
  return {
    campoDoParametro:
      erroDosParametros?.codigo === 'parametro_de_manejo_invalido' ? erroDosParametros.campo : undefined,
    faixas: erroDosParametros?.codigo === 'faixas_de_lotacao_invalidas' ? 'invalidas' : 'validas',
    classe: tamanho.ok ? undefined : tamanho.erro.classe,
    curvas: curvasInvalidas(padrao),
  };
}

export function contarInvalidos(invalidos: InvalidosDoRascunho) {
  const parametro = invalidos.campoDoParametro === undefined ? 0 : 1;
  const faixas = invalidos.faixas === 'invalidas' ? 1 : 0;
  const classe = invalidos.classe === undefined ? 0 : 1;
  return parametro + faixas + classe + invalidos.curvas.size;
}

export function textoDaSoma(distribuicaoMensal: readonly number[]) {
  const soma = emPercentual(distribuicaoMensal.reduce((total, fracao) => total + fracao, 0));
  const diferenca = Math.abs(100 - soma);
  if (diferenca === 0) return `✓ ${formatarNumero(soma)}%`;
  const falta = soma < 100 ? 'falta' : 'sobra';
  return `✕ ${formatarNumero(soma)}% · ${falta} ${formatarNumero(diferenca)}`;
}

function textoDoErroDaCurva(grupo: string, erro: ErroDeCurvaDeGanho) {
  if (erro.codigo === 'curva_de_ganho_nao_soma_1') {
    return `${nomeDoGrupo(grupo)} soma ${formatarNumero(emPercentual(erro.soma))}%, precisa somar 100%`;
  }
  return `${nomeDoGrupo(grupo)} tem um valor inválido`;
}

export function motivoDoBloqueio(invalidos: InvalidosDoRascunho, proximaVersao: number) {
  const total = contarInvalidos(invalidos);
  if (total === 0) return undefined;
  const curvas = [...invalidos.curvas].map(([grupo, erro]) => textoDoErroDaCurva(grupo, erro));
  const detalhe = curvas.length > 0 ? ` (${curvas.join('; ')})` : '';
  const itens = total === 1 ? '1 item inválido' : `${String(total)} itens inválidos`;
  return `"Publicar v${String(proximaVersao)}" fica desligado até corrigir ${itens}${detalhe}.`;
}
