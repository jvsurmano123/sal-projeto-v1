import type { PadraoDeManejoInformado } from '@central/dominio';
import type { AcaoEmAndamento } from '@central/ui';
import { useState } from 'react';
import { usePapeisDaSessao } from '../../acesso';
import { CabecalhoDaPagina, ehDiretoriaTecnica, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import {
  conteudoParaEditar,
  EditorDoPadraoDeManejo,
  type ConexaoDoEditor,
} from '../componentes/EditorDoPadraoDeManejo.tsx';
import {
  EsperaDaTela,
  ehSemPermissao,
  ehSemSinal,
  FalhaDaTela,
  SemVersaoPublicada,
} from '../componentes/EstadosDaTela.tsx';
import { usePadraoDeManejo } from '../dados/usePadraoDeManejo.ts';
import { AvisoDoResultado, type ResultadoDaAcao } from '../componentes/AvisoDoResultado.tsx';

export const prancheta = 'Parâmetros de manejo · editor' as const;

function SemPermissaoNosPadroes() {
  return (
    <TelaSemPermissao titulo="Os Padrões Máxima são da diretoria técnica">
      Só a diretoria técnica mantém os padrões. Para uma fazenda que foge do padrão, use o ajuste local na página da
      fazenda.
    </TelaSemPermissao>
  );
}

function useAcoesDoEditor(padrao: ReturnType<typeof usePadraoDeManejo>) {
  const [acao, setAcao] = useState<AcaoEmAndamento>('nenhuma');
  const [conexao, setConexao] = useState<ConexaoDoEditor>('com_sinal');
  const [resultado, setResultado] = useState<ResultadoDaAcao | null>(null);
  const executar = async (tipo: Exclude<AcaoEmAndamento, 'nenhuma'>, conteudo: PadraoDeManejoInformado) => {
    setAcao(tipo);
    setResultado(null);
    const feito = tipo === 'salvando' ? await padrao.salvar(conteudo) : await padrao.publicar(conteudo);
    setAcao('nenhuma');
    if (!feito.ok && ehSemSinal(feito.erro)) setConexao('sem_sinal');
    setResultado(feito.ok ? { tipo, situacao: 'feito' } : { tipo, situacao: 'falhou', codigo: feito.erro.codigo });
    if (feito.ok) padrao.recarregar();
  };
  return {
    acao,
    conexao,
    resultado,
    salvar: (conteudo: PadraoDeManejoInformado) => void executar('salvando', conteudo),
    publicar: (conteudo: PadraoDeManejoInformado) => void executar('publicando', conteudo),
    voltarAoSinal: () => {
      setConexao('com_sinal');
      setResultado(null);
    },
  };
}

function ConteudoDoEditor() {
  const padrao = usePadraoDeManejo();
  const acoes = useAcoesDoEditor(padrao);
  const { leitura } = padrao;
  if (leitura.tipo === 'carregando') return <EsperaDaTela rotulo="Abrindo os parâmetros de manejo…" />;
  if (leitura.tipo === 'falhou') {
    if (ehSemPermissao(leitura.erro)) return <SemPermissaoNosPadroes />;
    return <FalhaDaTela erro={leitura.erro} oQue="O padrão de manejo" aoTentarDeNovo={padrao.tentarDeNovo} />;
  }
  const documento = leitura.valor;
  const conteudo = documento === null ? undefined : conteudoParaEditar(documento);
  if (documento === null || conteudo === undefined) {
    return (
      <SemVersaoPublicada titulo="O padrão de manejo ainda não foi importado">
        A primeira versão vem da planilha "Manejo de Pastagem" na importação do Núcleo. Depois dela, as mudanças são
        feitas aqui.
      </SemVersaoPublicada>
    );
  }
  return (
    <>
      <AvisoDoResultado resultado={acoes.resultado} aoTentarDeNovo={acoes.voltarAoSinal} />
      <EditorDoPadraoDeManejo
        key={documento.versoes.length}
        documento={documento}
        conteudoInicial={conteudo}
        acaoEmAndamento={acoes.acao}
        conexao={acoes.conexao}
        aoSalvar={acoes.salvar}
        aoPublicar={acoes.publicar}
      />
    </>
  );
}

export function TelaParametrosDeManejo() {
  const papeis = usePapeisDaSessao();
  if (!ehDiretoriaTecnica(papeis)) return <SemPermissaoNosPadroes />;
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina
        sobretitulo="Padrões Máxima › Parâmetros de manejo"
        titulo="Parâmetros de manejo de pastagem"
      />
      <ConteudoDoEditor />
    </MolduraDaPagina>
  );
}
