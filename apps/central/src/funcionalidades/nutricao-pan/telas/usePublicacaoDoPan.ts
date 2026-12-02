import type { ResumoDoPan } from '@central/aplicacao';
import { useState } from 'react';
import type { AcoesDoPan } from '../dados/usePanDaFazenda.ts';

type Contexto = {
  readonly ano: number;
  readonly resumo: ResumoDoPan;
  readonly acoes: AcoesDoPan;
  readonly avisar: (aviso: string) => void;
};

export function usePublicacaoDoPan({ ano, resumo, acoes, avisar }: Contexto) {
  const [aberto, setAberto] = useState<'sim' | 'nao'>('nao');
  const [publicando, setPublicando] = useState<'sim' | 'nao'>('nao');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const proxima = (resumo.versaoPublicada ?? 0) + 1;

  const publicar = async () => {
    setPublicando('sim');
    setErro(undefined);
    const resultado = await acoes.publicar();
    setPublicando('nao');
    if (!resultado.ok) {
      setErro(resultado.erro.codigo);
      return;
    }
    setAberto('nao');
    avisar(`PAN ${String(ano)} · v${String(proxima)} publicado. Vale a partir de hoje.`);
  };

  return {
    aberto,
    publicando,
    erro,
    abrir: () => {
      setErro(undefined);
      setAberto('sim');
    },
    fechar: () => {
      setAberto('nao');
    },
    publicar: () => void publicar(),
  };
}
