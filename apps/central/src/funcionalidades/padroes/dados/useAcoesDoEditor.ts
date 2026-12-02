import type { Resultado } from '@central/dominio';
import type { AcaoEmAndamento } from '@central/ui';
import { useState } from 'react';
import type { ResultadoDaAcao } from '../componentes/AvisoDoResultado.tsx';
import type { ConexaoDoEditor } from '../componentes/EditorDoPadraoDeManejo.tsx';
import { ehSemSinal } from '../componentes/EstadosDaTela.tsx';

type Gravacao<C> = (conteudo: C) => Promise<Resultado<unknown, { readonly codigo: string }>>;

export type DocumentoEditavel<C> = {
  readonly salvar: Gravacao<C>;
  readonly publicar: Gravacao<C>;
  readonly recarregar: () => void;
};

export function useAcoesDoEditor<C>(documento: DocumentoEditavel<C>) {
  const [acao, setAcao] = useState<AcaoEmAndamento>('nenhuma');
  const [conexao, setConexao] = useState<ConexaoDoEditor>('com_sinal');
  const [resultado, setResultado] = useState<ResultadoDaAcao | null>(null);
  const executar = async (tipo: Exclude<AcaoEmAndamento, 'nenhuma'>, conteudo: C) => {
    setAcao(tipo);
    setResultado(null);
    const feito = tipo === 'salvando' ? await documento.salvar(conteudo) : await documento.publicar(conteudo);
    setAcao('nenhuma');
    if (!feito.ok && ehSemSinal(feito.erro)) setConexao('sem_sinal');
    setResultado(feito.ok ? { tipo, situacao: 'feito' } : { tipo, situacao: 'falhou', codigo: feito.erro.codigo });
    if (feito.ok) documento.recarregar();
  };
  return {
    acao,
    conexao,
    resultado,
    salvar: (conteudo: C) => void executar('salvando', conteudo),
    publicar: (conteudo: C) => void executar('publicando', conteudo),
    voltarAoSinal: () => {
      setConexao('com_sinal');
      setResultado(null);
    },
  };
}
