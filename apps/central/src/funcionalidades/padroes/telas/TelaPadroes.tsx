import type { DocumentoDoPadraoDeManejo } from '@central/dominio';
import { usePapeisDaSessao } from '../../acesso';
import {
  CAMINHO_DAS_FORRAGEIRAS,
  CAMINHO_DOS_PARAMETROS_DE_MANEJO,
  CabecalhoDaPagina,
  ehDiretoriaTecnica,
  MolduraDaPagina,
  TelaSemPermissao,
} from '../../casca';
import { EsperaDaTela, ehSemPermissao, FalhaDaTela } from '../componentes/EstadosDaTela.tsx';
import { formatarDia, textoDeQuantidade } from '../componentes/formatos.ts';
import { mudancasDoPadrao } from '../componentes/mudancasDoPadrao.ts';
import { PainelDeVersoes } from '../componentes/PainelDeVersoes.tsx';
import { RegraDasVersoes } from '../componentes/RegraDasVersoes.tsx';
import { TabelaDosPadroes, type LinhaDoPadrao } from '../componentes/TabelaDosPadroes.tsx';
import { useVisaoGeralDosPadroes, type VisaoGeralDosPadroes } from '../dados/useVisaoGeralDosPadroes.ts';

export const prancheta = 'T-600' as const;

function textoDoRascunho(manejo: DocumentoDoPadraoDeManejo) {
  const vigente = manejo.versoes.at(-1);
  if (manejo.rascunho === null) return undefined;
  const alteracoes = vigente === undefined ? 0 : mudancasDoPadrao(vigente.conteudo, manejo.rascunho.conteudo).length;
  return `Rascunho v${String((vigente?.numero ?? 0) + 1)} · ${textoDeQuantidade(alteracoes, 'alteração', 'alterações')}`;
}

function linhaDoManejo(manejo: VisaoGeralDosPadroes['manejo']): LinhaDoPadrao {
  const vigente = manejo?.versoes.at(-1);
  return {
    codigo: '—',
    nome: 'Parâmetros de manejo',
    endereco: CAMINHO_DOS_PARAMETROS_DE_MANEJO,
    versaoEmUso: vigente === undefined ? 'sem versão' : `v${String(vigente.numero)}`,
    publicada: vigente === undefined ? '—' : formatarDia(vigente.vigenteDesde),
    rascunho: manejo === null ? undefined : textoDoRascunho(manejo),
  };
}

function linhaDasForrageiras(forrageiras: VisaoGeralDosPadroes['forrageiras']): LinhaDoPadrao {
  return {
    codigo: 'T-602',
    nome: 'Forrageiras',
    endereco: CAMINHO_DAS_FORRAGEIRAS,
    versaoEmUso: forrageiras === null ? 'sem versão' : `v${String(forrageiras.versao)}`,
    publicada: forrageiras === null ? '—' : formatarDia(forrageiras.vigenteDesde),
    rascunho: undefined,
  };
}

function ConteudoDaVisaoGeral() {
  const { leitura, tentarDeNovo } = useVisaoGeralDosPadroes();
  if (leitura.tipo === 'carregando') return <EsperaDaTela rotulo="Abrindo os padrões…" />;
  if (leitura.tipo === 'falhou') {
    if (ehSemPermissao(leitura.erro)) return <SemPermissaoNosPadroes />;
    return <FalhaDaTela erro={leitura.erro} oQue="Os padrões" aoTentarDeNovo={tentarDeNovo} />;
  }
  const { manejo, forrageiras } = leitura.valor;
  return (
    <>
      <TabelaDosPadroes linhas={[linhaDasForrageiras(forrageiras), linhaDoManejo(manejo)]} />
      {manejo === null ? null : (
        <div className="max-w-[640px]">
          <h2 className="pb-3 font-display text-titulo-2 font-semibold text-foreground">
            Parâmetros de manejo · o que mudou em cada versão
          </h2>
          <PainelDeVersoes documento={manejo} />
        </div>
      )}
    </>
  );
}

function SemPermissaoNosPadroes() {
  return (
    <TelaSemPermissao titulo="Os Padrões Máxima são da diretoria técnica">
      Só a diretoria técnica mantém os padrões. Se um padrão precisar mudar, fale com ela.
    </TelaSemPermissao>
  );
}

export function TelaPadroes() {
  const papeis = usePapeisDaSessao();
  if (!ehDiretoriaTecnica(papeis)) return <SemPermissaoNosPadroes />;
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Padrões Máxima · Diretoria técnica" titulo="Padrões e versões" />
      <RegraDasVersoes />
      <ConteudoDaVisaoGeral />
    </MolduraDaPagina>
  );
}
