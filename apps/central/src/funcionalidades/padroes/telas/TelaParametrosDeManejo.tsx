import { usePapeisDaSessao } from '../../acesso';
import { CabecalhoDaPagina, ehDiretoriaTecnica, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import { AvisoDoResultado } from '../componentes/AvisoDoResultado.tsx';
import { conteudoParaEditar, EditorDoPadraoDeManejo } from '../componentes/EditorDoPadraoDeManejo.tsx';
import { EsperaDaTela, ehSemPermissao, FalhaDaTela, SemVersaoPublicada } from '../componentes/EstadosDaTela.tsx';
import { useAcoesDoEditor } from '../dados/useAcoesDoEditor.ts';
import { usePadraoDeManejo } from '../dados/usePadraoDeManejo.ts';

export const prancheta = 'Parâmetros de manejo · editor' as const;

function SemPermissaoNosPadroes() {
  return (
    <TelaSemPermissao titulo="Os Padrões Máxima são da diretoria técnica">
      Só a diretoria técnica mantém os padrões. Para uma fazenda que foge do padrão, use o ajuste local na página da
      fazenda.
    </TelaSemPermissao>
  );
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
