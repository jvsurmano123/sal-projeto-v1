import type { DocumentoDoPadraoDeManejo } from '@central/dominio';
import { usePapeisDaSessao } from '../../acesso';
import { CabecalhoDaPagina, ehDiretoriaTecnica, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import { EsperaDaTela, ehSemPermissao, FalhaDaTela } from '../componentes/EstadosDaTela.tsx';
import { formatarDia, textoDeQuantidade } from '../componentes/formatos.ts';
import { mudancasDoPadrao } from '../componentes/mudancasDoPadrao.ts';
import { PainelDeVersoes } from '../componentes/PainelDeVersoes.tsx';
import { RegraDasVersoes } from '../componentes/RegraDasVersoes.tsx';
import { TabelaDosPadroes, type LinhaDoPadrao } from '../componentes/TabelaDosPadroes.tsx';
import {
  CATALOGO_DOS_PADROES,
  motivoDoPadraoSemEfeito,
  type ItemDoCatalogo,
  type ResumoDoCatalogo,
} from '../../padroes-maxima/dados/catalogoDosPadroes.ts';
import { useVisaoGeralDosPadroes, type VisaoGeralDosPadroes } from '../dados/useVisaoGeralDosPadroes.ts';

export const prancheta = 'T-600' as const;

function textoDoRascunho(manejo: DocumentoDoPadraoDeManejo) {
  const vigente = manejo.versoes.at(-1);
  if (manejo.rascunho === null) return undefined;
  const alteracoes = vigente === undefined ? 0 : mudancasDoPadrao(vigente.conteudo, manejo.rascunho.conteudo).length;
  return `Rascunho v${String((vigente?.numero ?? 0) + 1)} · ${textoDeQuantidade(alteracoes, 'alteração', 'alterações')}`;
}

type ResumoDaVersao = { readonly versao: number; readonly publicadaEm: string };

const RESUMO_POR_ITEM: Readonly<Record<ResumoDoCatalogo, (visao: VisaoGeralDosPadroes) => ResumoDaVersao | null>> = {
  categorias: ({ tabelas }) => tabelas?.categorias ?? null,
  racas: ({ tabelas }) => tabelas?.racas ?? null,
  causas_morte: ({ tabelas }) => tabelas?.causas ?? null,
  metas: ({ tabelas }) => tabelas?.metas ?? null,
  trilha: ({ tabelas }) => tabelas?.trilha ?? null,
  insumos: ({ tabelas }) => tabelas?.insumos ?? null,
  km_padrao: ({ tabelas }) => tabelas?.km ?? null,
  modelos_sanitarios: ({ tabelas }) => tabelas?.modelosSanitarios ?? null,
  alertas: ({ tabelas }) => tabelas?.alertas ?? null,
  saude: ({ tabelas }) => tabelas?.saude ?? null,
  roteiro_visita: ({ tabelas }) => tabelas?.roteiro ?? null,
  forrageiras: ({ forrageiras }) =>
    forrageiras === null ? null : { versao: forrageiras.versao, publicadaEm: forrageiras.vigenteDesde },
  parametros_manejo: ({ manejo }) => {
    const vigente = manejo?.versoes.at(-1);
    return vigente === undefined ? null : { versao: vigente.numero, publicadaEm: vigente.vigenteDesde };
  },
};

function resumoDoItem(item: ItemDoCatalogo, visao: VisaoGeralDosPadroes): ResumoDaVersao | null {
  return item.resumo === null ? null : RESUMO_POR_ITEM[item.resumo](visao);
}

function linhaDoItem(item: ItemDoCatalogo, visao: VisaoGeralDosPadroes): LinhaDoPadrao {
  const resumo = resumoDoItem(item, visao);
  const disponivel = item.leitor !== null;
  return {
    chave: item.tipo,
    codigo: item.tela,
    nome: item.nome,
    endereco: item.endereco,
    consumidor: item.leitor ?? motivoDoPadraoSemEfeito(item.tipo),
    disponivel,
    versaoEmUso: resumo === null ? 'sem versão' : `v${String(resumo.versao)}`,
    publicada: resumo === null ? '—' : formatarDia(resumo.publicadaEm),
    rascunho: item.tipo === 'parametros_manejo' && visao.manejo !== null ? textoDoRascunho(visao.manejo) : undefined,
  };
}

function ConteudoDaVisaoGeral() {
  const { leitura, tentarDeNovo } = useVisaoGeralDosPadroes();
  if (leitura.tipo === 'carregando') return <EsperaDaTela rotulo="Abrindo os padrões…" />;
  if (leitura.tipo === 'falhou') {
    if (ehSemPermissao(leitura.erro)) return <SemPermissaoNosPadroes />;
    return <FalhaDaTela erro={leitura.erro} oQue="Os padrões" aoTentarDeNovo={tentarDeNovo} />;
  }
  const visao = leitura.valor;
  return (
    <>
      <TabelaDosPadroes linhas={CATALOGO_DOS_PADROES.map((item) => linhaDoItem(item, visao))} />
      {visao.manejo === null ? null : (
        <div className="max-w-[640px]">
          <h2 className="pb-3 font-display text-titulo-2 font-semibold text-foreground">
            Parâmetros de manejo · o que mudou em cada versão
          </h2>
          <PainelDeVersoes documento={visao.manejo} />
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
