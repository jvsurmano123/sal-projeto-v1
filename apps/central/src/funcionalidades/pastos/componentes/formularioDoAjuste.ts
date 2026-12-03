import type { ChaveReutilizada, ErroDoAjusteDoPasto, ForrageiraDoPadrao, PastoDaLista } from '@central/aplicacao';
import { lerNumero, numero } from './formatos.ts';

export type CampoAjustavel = 'producaoPotencial' | 'diferimento';

export type FormularioDoAjuste = {
  readonly forrageiraId: string;
  readonly areaEfetiva: string;
  readonly valores: Readonly<Record<CampoAjustavel, string>>;
  readonly motivos: Readonly<Record<CampoAjustavel, string>>;
};

export type CampoDoFormulario = 'areaEfetiva' | CampoAjustavel | `motivo_${CampoAjustavel}` | 'geral';

export type ErrosDoFormulario = Partial<Record<CampoDoFormulario, string>>;

export const CAMPOS_AJUSTAVEIS: ReadonlyArray<CampoAjustavel> = ['producaoPotencial', 'diferimento'];

const PERCENTUAL = 100;
const SEPARADOR_DE_MOTIVOS = ' · ';

function forrageiraDe(padrao: ReadonlyArray<ForrageiraDoPadrao>, forrageiraId: string | undefined) {
  return padrao.find((forrageira) => forrageira.forrageiraId === forrageiraId) ?? padrao[0];
}

export function padraoDoCampo(
  padrao: ReadonlyArray<ForrageiraDoPadrao>,
  forrageiraId: string,
  campo: CampoAjustavel,
): number | undefined {
  return forrageiraDe(padrao, forrageiraId)?.parametros[campo];
}

export function formularioInicial(pasto: PastoDaLista, padrao: ReadonlyArray<ForrageiraDoPadrao>): FormularioDoAjuste {
  const forrageira = forrageiraDe(padrao, pasto.cadastro?.forrageiraId);
  const ajuste = pasto.cadastro?.ajuste;
  const valor = (campo: CampoAjustavel) => {
    const ajustado = ajuste?.valores[campo];
    const padraoDoValor = forrageira?.parametros[campo];
    if (ajustado !== undefined) return numero(ajustado);
    return padraoDoValor === undefined ? '' : numero(padraoDoValor);
  };
  const primeiroAjustado = CAMPOS_AJUSTAVEIS.find((campo) => ajuste?.valores[campo] !== undefined);
  const motivo = (campo: CampoAjustavel) => (campo === primeiroAjustado ? (ajuste?.justificativa ?? '') : '');
  return {
    forrageiraId: forrageira?.forrageiraId ?? '',
    areaEfetiva: numero((pasto.cadastro?.fracaoDeAreaEfetiva ?? 1) * PERCENTUAL),
    valores: { producaoPotencial: valor('producaoPotencial'), diferimento: valor('diferimento') },
    motivos: { producaoPotencial: motivo('producaoPotencial'), diferimento: motivo('diferimento') },
  };
}

export function camposAjustados(
  formulario: FormularioDoAjuste,
  padrao: ReadonlyArray<ForrageiraDoPadrao>,
): ReadonlyArray<CampoAjustavel> {
  return CAMPOS_AJUSTAVEIS.filter((campo) => {
    const informado = lerNumero(formulario.valores[campo]);
    return !Number.isNaN(informado) && informado !== padraoDoCampo(padrao, formulario.forrageiraId, campo);
  });
}

export function pedidoDoFormulario(formulario: FormularioDoAjuste, padrao: ReadonlyArray<ForrageiraDoPadrao>) {
  const ajustados = camposAjustados(formulario, padrao);
  const motivos = (ajustados.length > 0 ? ajustados : CAMPOS_AJUSTAVEIS)
    .map((campo) => formulario.motivos[campo].trim())
    .filter((motivo) => motivo !== '');
  return {
    forrageiraId: formulario.forrageiraId,
    fracaoDaAreaEfetiva: lerNumero(formulario.areaEfetiva) / PERCENTUAL,
    justificativa: motivos.join(SEPARADOR_DE_MOTIVOS),
    valores: Object.fromEntries(ajustados.map((campo) => [campo, lerNumero(formulario.valores[campo])])),
  };
}

function errosDoMotivo(ajustados: ReadonlyArray<CampoAjustavel>, motivos: FormularioDoAjuste['motivos']) {
  const semMotivo = (ajustados.length > 0 ? ajustados : CAMPOS_AJUSTAVEIS.slice(0, 1)).filter(
    (campo) => motivos[campo].trim() === '',
  );
  return Object.fromEntries(
    semMotivo.map((campo) => [`motivo_${campo}`, 'Informe o motivo do ajuste. Sem motivo, o ajuste não é salvo.']),
  );
}

const ERRO_DO_CAMPO: Readonly<
  Partial<Record<ErroDoAjusteDoPasto['codigo'] | ChaveReutilizada['codigo'], ErrosDoFormulario>>
> = {
  fracao_invalida: { areaEfetiva: 'Informe a área efetiva entre 1% e 100% da área formada.' },
  area_efetiva_zerada: { areaEfetiva: 'Informe a área efetiva entre 1% e 100% da área formada.' },
  diferimento_acima_da_producao_efetiva: { diferimento: 'O diferimento não pode passar da produção do ano.' },
  diferimento_acima_da_producao_potencial: { diferimento: 'O diferimento não pode passar da produção do ano.' },
  sem_conexao: { geral: 'Sem sinal: o ajuste precisa de internet para ser salvo. Confira a conexão e tente de novo.' },
};

export function errosDoAjuste(
  erro: ErroDoAjusteDoPasto | ChaveReutilizada,
  contexto: { readonly ajustados: ReadonlyArray<CampoAjustavel>; readonly motivos: FormularioDoAjuste['motivos'] },
): ErrosDoFormulario {
  if (erro.codigo === 'ajuste_local_sem_justificativa') return errosDoMotivo(contexto.ajustados, contexto.motivos);
  if (erro.codigo === 'parametro_da_forrageira_invalido') {
    return {
      [erro.campo === 'diferimento' ? 'diferimento' : 'producaoPotencial']: 'Informe um número maior que zero.',
    };
  }
  return (
    ERRO_DO_CAMPO[erro.codigo] ?? {
      geral: 'Não foi possível salvar o ajuste agora. Confira os valores e tente de novo.',
    }
  );
}
