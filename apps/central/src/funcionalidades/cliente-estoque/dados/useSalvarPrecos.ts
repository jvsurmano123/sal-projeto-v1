import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { useState } from 'react';
import { useGravacaoDeDocumento } from '../../cliente/index.ts';

export function useSalvarPrecos(fazendaId: string, aoRecarregar: () => void) {
  const gravacao = useGravacaoDeDocumento();
  const [alterados, setAlterados] = useState<ReadonlyArray<PrecoDoClienteDaTelaDeEstoque> | null>(null);
  const salvar = (atuais: ReadonlyArray<PrecoDoClienteDaTelaDeEstoque>, novo: PrecoDoClienteDaTelaDeEstoque) => {
    const lista = [...(alterados ?? atuais), novo];
    setAlterados(lista);
    void gravacao
      .gravar({
        fazendaId,
        tipo: 'tabela_precos',
        ano: null,
        acao: 'publicar',
        entrada: { precos: [...lista] },
      })
      .then((gravou) => {
        if (gravou) aoRecarregar();
      });
  };
  return { erro: gravacao.erro, salvar };
}
