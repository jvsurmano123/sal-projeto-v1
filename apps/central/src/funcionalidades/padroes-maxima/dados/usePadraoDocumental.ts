import type { FalhaDoPedidoDoPadrao } from '@central/aplicacao';
import type { ConteudoDoTipo, TipoDePadraoDocumental } from '@central/dominio';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { useLeitura } from '../../comum';

export type AcaoNoPadrao = 'nenhuma' | 'salvando' | 'publicando';

export type AvisoDaGravacao =
  { readonly tipo: 'salvo' } | { readonly tipo: 'publicado' } | { readonly tipo: 'falhou'; readonly texto: string };

export type GravacaoDoPadrao<C> = {
  readonly acao: AcaoNoPadrao;
  readonly aviso: AvisoDaGravacao | null;
  readonly salvar: (conteudo: C, aoGuardar?: () => void) => void;
  readonly publicar: (conteudo: C, aoGuardar?: () => void) => void;
};

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  conteudo_invalido: 'O rascunho tem item inválido: corrija antes de publicar.',
  sem_rascunho: 'Não há rascunho para publicar.',
  vigencia_antes_da_versao_vigente: 'A versão em uso começa depois de hoje: publique a partir dela.',
};

export function textoDaFalhaDoPadrao(falha: FalhaDoPedidoDoPadrao): string {
  switch (falha.codigo) {
    case 'sem_conexao':
      return 'Sem sinal: nada foi gravado. Tente de novo quando conectar.';
    case 'falha_no_servidor':
      return 'O servidor não respondeu: nada foi gravado. Tente de novo.';
    case 'sem_permissao':
      return 'Só a diretoria técnica edita e publica os Padrões Máxima.';
    case 'recusado':
      return TEXTO_DA_RECUSA[falha.motivo] ?? 'O servidor recusou o padrão: confira os itens.';
  }
}

export function usePadraoDocumental<T extends TipoDePadraoDocumental>(tipo: T) {
  const { padroesDocumentais } = useCasosDeUso();
  const ler = useCallback(() => padroesDocumentais.lerPadraoDocumental(tipo), [padroesDocumentais, tipo]);
  const leitura = useLeitura(ler);
  const [acao, setAcao] = useState<AcaoNoPadrao>('nenhuma');
  const [aviso, setAviso] = useState<AvisoDaGravacao | null>(null);
  const { atualizar } = leitura;

  const executar = async (
    pedida: Exclude<AcaoNoPadrao, 'nenhuma'>,
    conteudo: ConteudoDoTipo<T>,
    aoGuardar?: () => void,
  ) => {
    setAcao(pedida);
    setAviso(null);
    const salvo = await padroesDocumentais.salvarRascunhoDoPadrao(conteudo);
    if (salvo.ok) aoGuardar?.();
    const feito = !salvo.ok || pedida === 'salvando' ? salvo : await padroesDocumentais.publicarPadraoDocumental(tipo);
    setAcao('nenhuma');
    if (!feito.ok) {
      setAviso({ tipo: 'falhou', texto: textoDaFalhaDoPadrao(feito.erro) });
      return;
    }
    setAviso({ tipo: pedida === 'salvando' ? 'salvo' : 'publicado' });
    atualizar();
  };

  const gravacao: GravacaoDoPadrao<ConteudoDoTipo<T>> = {
    acao,
    aviso,
    salvar: (conteudo, aoGuardar) => void executar('salvando', conteudo, aoGuardar),
    publicar: (conteudo, aoGuardar) => void executar('publicando', conteudo, aoGuardar),
  };
  return { leitura, gravacao };
}
