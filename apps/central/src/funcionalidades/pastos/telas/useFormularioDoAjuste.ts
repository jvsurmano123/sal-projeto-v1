import type { AjusteDoPastoConferido, ForrageiraDoPadrao, PastoDaLista } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import type { AcoesDoAjuste } from '../dados/useAjusteDoPasto.ts';
import {
  camposAjustados,
  errosDoAjuste,
  formularioInicial,
  padraoDoCampo,
  pedidoDoFormulario,
  type CampoAjustavel,
  type ErrosDoFormulario,
  type FormularioDoAjuste,
} from '../componentes/formularioDoAjuste.ts';
import { numero } from '../componentes/formatos.ts';

const JUSTIFICATIVA_DA_PREVIA = 'Prévia do suporte antes de salvar';

export type SituacaoDoSalvamento = 'parado' | 'salvando' | 'salvo';

function usePrevia(acoes: AcoesDoAjuste, formulario: FormularioDoAjuste, padrao: ReadonlyArray<ForrageiraDoPadrao>) {
  const [previa, setPrevia] = useState<AjusteDoPastoConferido | undefined>(undefined);
  useEffect(() => {
    let ativo = true;
    const pedido = pedidoDoFormulario(formulario, padrao);
    const justificativa = pedido.justificativa === '' ? JUSTIFICATIVA_DA_PREVIA : pedido.justificativa;
    void acoes.conferir({ ...pedido, justificativa }).then((conferido) => {
      if (ativo) setPrevia(conferido.ok ? conferido.valor : undefined);
    });
    return () => {
      ativo = false;
    };
  }, [acoes, formulario, padrao]);
  return previa;
}

export function useFormularioDoAjuste(props: {
  readonly pasto: PastoDaLista;
  readonly padrao: ReadonlyArray<ForrageiraDoPadrao>;
  readonly acoes: AcoesDoAjuste;
  readonly aoSalvar: () => void;
}) {
  const { pasto, padrao, acoes } = props;
  const [formulario, setFormulario] = useState(() => formularioInicial(pasto, padrao));
  const [erros, setErros] = useState<ErrosDoFormulario>({});
  const [situacao, setSituacao] = useState<SituacaoDoSalvamento>('parado');
  const previa = usePrevia(acoes, formulario, padrao);

  const mudar = (novo: FormularioDoAjuste) => {
    setFormulario(novo);
    setSituacao('parado');
  };

  const salvar = async () => {
    setSituacao('salvando');
    const salvo = await acoes.salvar(pedidoDoFormulario(formulario, padrao));
    if (salvo.ok) {
      setErros({});
      setSituacao('salvo');
      props.aoSalvar();
      return;
    }
    setSituacao('parado');
    setErros(
      errosDoAjuste(salvo.erro, { ajustados: camposAjustados(formulario, padrao), motivos: formulario.motivos }),
    );
  };

  const voltarAoPadrao = (campos: ReadonlyArray<CampoAjustavel>) => {
    const valores = { ...formulario.valores };
    const motivos = { ...formulario.motivos };
    for (const campo of campos) {
      valores[campo] = numero(padraoDoCampo(padrao, formulario.forrageiraId, campo) ?? 0);
      motivos[campo] = '';
    }
    mudar({ ...formulario, valores, motivos });
  };

  return { formulario, erros, situacao, previa, mudar, salvar, voltarAoPadrao };
}

export type FormularioEmEdicao = ReturnType<typeof useFormularioDoAjuste>;
