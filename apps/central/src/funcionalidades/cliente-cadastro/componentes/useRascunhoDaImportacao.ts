import type { DadosDaImportacaoDaTelaDeCadastro } from '@central/aplicacao';
import { useState } from 'react';

export type PoligonoEmEdicao = {
  readonly incluir: boolean;
  readonly nome: string;
  readonly retiroId: string;
  readonly capacidade: string;
};

export const RETIRO_PADRAO = '';

function inicial(conteudo: DadosDaImportacaoDaTelaDeCadastro): Readonly<Record<string, PoligonoEmEdicao>> {
  return Object.fromEntries(
    conteudo.poligonos.map((poligono) => [
      poligono.id,
      {
        incluir: true,
        nome: poligono.nome,
        retiroId: poligono.retiroId ?? RETIRO_PADRAO,
        capacidade: poligono.capacidadeUa === null ? '' : String(poligono.capacidadeUa),
      },
    ]),
  );
}

export function useRascunhoDaImportacao(conteudo: DadosDaImportacaoDaTelaDeCadastro) {
  const [itens, setItens] = useState(() => inicial(conteudo));
  const [retiroPadraoId, setRetiroPadraoId] = useState(conteudo.retiroPadraoId);
  const escolherPadrao = (id: string) => {
    setRetiroPadraoId(id);
    setItens((atuais) =>
      Object.fromEntries(
        Object.entries(atuais).map(([chave, item]) => [
          chave,
          item.retiroId === RETIRO_PADRAO ? { ...item, retiroId: id } : item,
        ]),
      ),
    );
  };
  const atualizar = (id: string, mudanca: Partial<PoligonoEmEdicao>) => {
    setItens((atuais) => {
      const atual = atuais[id];
      return atual === undefined ? atuais : { ...atuais, [id]: { ...atual, ...mudanca } };
    });
  };
  const incluidos = conteudo.poligonos.filter((poligono) => itens[poligono.id]?.incluir === true);
  const semNome = incluidos.filter((poligono) => (itens[poligono.id]?.nome.trim() ?? '') === '');
  const semRetiro = incluidos.filter((poligono) => itens[poligono.id]?.retiroId === RETIRO_PADRAO);
  return { itens, retiroPadraoId, escolherPadrao, atualizar, incluidos, semNome, semRetiro };
}
