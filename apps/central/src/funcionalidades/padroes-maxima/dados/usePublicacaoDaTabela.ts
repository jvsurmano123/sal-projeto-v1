import type { ConteudoDoPadraoDeTabela, TipoDePadraoDeTabela } from '@central/contratos';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type AvisoDaPublicacao =
  { readonly tipo: 'publicado'; readonly texto: string } | { readonly tipo: 'falhou'; readonly texto: string };

function textoDaFalha(codigo: string): string {
  switch (codigo) {
    case 'sem_conexao':
      return 'Sem sinal: nada foi publicado. Tente de novo quando conectar.';
    case 'sem_permissao':
      return 'Só a diretoria técnica edita e publica os Padrões Máxima.';
    default:
      return 'O servidor não respondeu: nada foi publicado. Tente de novo.';
  }
}

function resumoDoConteudo(conteudo: ConteudoDoPadraoDeTabela): string {
  const texto = JSON.stringify(conteudo);
  let hash = 2166136261;
  for (let posicao = 0; posicao < texto.length; posicao += 1) {
    hash ^= texto.charCodeAt(posicao);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function usePublicacaoDaTabela(tipo: TipoDePadraoDeTabela, versao: number, aoPublicar: () => void) {
  const { padroesDeTabela } = useCasosDeUso();
  const [acao, setAcao] = useState<'nenhuma' | 'publicando'>('nenhuma');
  const [aviso, setAviso] = useState<AvisoDaPublicacao | null>(null);
  const chave = useRef<string | null>(null);

  const publicar = async (conteudo: ConteudoDoPadraoDeTabela) => {
    setAcao('publicando');
    setAviso(null);
    chave.current ??= `${tipo}:${String(versao)}:${resumoDoConteudo(conteudo)}`;
    const feito = await padroesDeTabela.publicar({ tipo, conteudo, chaveDePedido: chave.current });
    setAcao('nenhuma');
    if (!feito.ok) {
      setAviso({ tipo: 'falhou', texto: textoDaFalha(feito.erro.codigo) });
      return;
    }
    chave.current = null;
    setAviso({ tipo: 'publicado', texto: `Publicada a versão ${String(feito.valor)}.` });
    aoPublicar();
  };

  return { acao, aviso, publicar };
}
