import type { PastoDaLista } from '@central/aplicacao';
import { useState } from 'react';
import { errosDoCadastro, type ErrosDoCadastro } from '../componentes/errosDoCadastro.ts';
import { lerNumero, numero } from '../componentes/formatos.ts';
import type { AcoesDoCadastroDosPastos } from '../dados/useCadastroDosPastos.ts';

export type CadastroEmEdicao = { readonly retiroId: string; readonly areaFormada: string };

export type SalvamentoDoCadastro = 'sem_mudanca' | 'salvo' | 'recusado';

function cadastroInicial(pasto: PastoDaLista): CadastroEmEdicao {
  return { retiroId: pasto.retiroId, areaFormada: numero(pasto.areaFormada, 1) };
}

export function useCadastroDoPasto(pasto: PastoDaLista, acoes: AcoesDoCadastroDosPastos) {
  const [cadastro, setCadastro] = useState<CadastroEmEdicao>(() => cadastroInicial(pasto));
  const [erros, setErros] = useState<ErrosDoCadastro>({});
  const inicial = cadastroInicial(pasto);
  const mudou = cadastro.retiroId !== inicial.retiroId || cadastro.areaFormada !== inicial.areaFormada;

  const salvarSeMudou = async (): Promise<SalvamentoDoCadastro> => {
    if (!mudou) return 'sem_mudanca';
    const alterado = await acoes.alterar({
      pastoId: pasto.pastoId,
      nome: pasto.nome,
      retiroId: cadastro.retiroId,
      areaFormada: lerNumero(cadastro.areaFormada),
    });
    if (!alterado.ok) {
      setErros(errosDoCadastro(alterado.erro));
      return 'recusado';
    }
    setErros({});
    return 'salvo';
  };

  return { cadastro, erros, mudou, mudar: setCadastro, salvarSeMudou };
}

export type CadastroDoPastoEmEdicao = ReturnType<typeof useCadastroDoPasto>;
