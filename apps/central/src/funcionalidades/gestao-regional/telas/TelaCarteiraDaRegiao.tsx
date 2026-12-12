import { Botao, TabelaDensa } from '@central/ui';
import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { CAMINHOS_DA_MAXIMA, MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura, Filtros } from '../../comum';
import { AbasDaHome } from '../componentes/AbasDaHome.tsx';
import { nomeDaPlanilhaDaGestao } from '../componentes/celulasDaPlanilha.ts';
import { abasDaPlanilhaDaCarteira } from '../componentes/planilhaDaCarteira.ts';
import { useExportacaoDaGestao } from '../componentes/useExportacaoDaGestao.tsx';
import { colunasDaCarteira, filtrarCarteira, type FiltroDaCarteira } from '../componentes/colunasDaCarteira.tsx';
import { LinkDeAcaoPrincipal } from '../componentes/LinkDeAcaoPrincipal.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import { topoDaLeitura } from '../componentes/topoDaLeitura.ts';
import type { CarteiraDaRegiaoDeExemplo } from '../tipos.ts';
import { useLeituraDaGestao } from '../componentes/useLeituraDaGestao.ts';

export const prancheta = 'T-301' as const;

const FILTROS = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'criticos', rotulo: 'Crítico e atenção' },
  { valor: 'renovacao', rotulo: 'Renovação em 60 dias' },
  { valor: 'satisfacao_baixa', rotulo: 'Satisfação baixa' },
  { valor: 'sem_consultor', rotulo: 'Sem consultor' },
] as const;

function Faixa(props: { readonly valor: number; readonly total: number; readonly cor: string }) {
  return <span className={props.cor} style={{ width: `${String((props.valor / props.total) * 100)}%` }} />;
}

function NotaMedia({ nota }: { readonly nota: number | null }) {
  if (nota === null) {
    return (
      <div className="flex flex-col">
        <span className="text-[13px] text-muted-foreground">Nota de saúde média</span>
        <span className="text-titulo-3 font-semibold text-muted-foreground">sem base</span>
        <span className="text-[13px] text-muted-foreground">A nota de saúde ainda não é calculada no banco.</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col">
      <span className="text-[13px] text-muted-foreground">Nota de saúde média</span>
      <span className="text-4xl font-semibold tabular-nums">
        {nota} <span className="text-sm font-normal text-muted-foreground">/ 100 · com satisfação</span>
      </span>
    </div>
  );
}

function ResumoDaSaude({ carteira }: { readonly carteira: CarteiraDaRegiaoDeExemplo }) {
  const total = carteira.naMeta + carteira.atencao + carteira.critico;
  return (
    <Cartao>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <NotaMedia nota={carteira.notaMedia} />
        {total === 0 ? null : (
          <div className="flex min-w-60 grow flex-col gap-2">
            <div aria-hidden="true" className="flex h-2.5 w-full">
              <Faixa valor={carteira.naMeta} total={total} cor="bg-status-ok" />
              <Faixa valor={carteira.atencao} total={total} cor="bg-status-warning" />
              <Faixa valor={carteira.critico} total={total} cor="bg-status-danger" />
            </div>
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CircleCheck aria-hidden="true" className="size-4 text-status-ok" />
                {carteira.naMeta} na meta
              </span>
              <span className="inline-flex items-center gap-1.5">
                <TriangleAlert aria-hidden="true" className="size-4 text-status-warning" />
                {carteira.atencao} atenção
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleX aria-hidden="true" className="size-4 text-status-danger" />
                {carteira.critico} crítico
              </span>
              <span className="text-muted-foreground">· {carteira.emImplantacao} em implantação, sem base ainda</span>
            </p>
          </div>
        )}
      </div>
    </Cartao>
  );
}

function ConteudoDaCarteira({ carteira }: { readonly carteira: CarteiraDaRegiaoDeExemplo }) {
  const [filtro, setFiltro] = useState<FiltroDaCarteira>('todos');
  const exportacao = useExportacaoDaGestao();
  return (
    <>
      <ResumoDaSaude carteira={carteira} />
      <Filtros rotulo="Filtrar clientes" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <TabelaDensa
        rotulo="Clientes da região"
        colunas={colunasDaCarteira}
        linhas={filtrarCarteira(carteira.clientes, filtro)}
        chaveDaLinha={({ id }) => id}
        busca={{ rotulo: 'Buscar cliente', textoDaLinha: ({ nome, responsavel }) => `${nome} ${responsavel}` }}
        contador={(visiveis) => `${String(visiveis.length)} de ${String(carteira.totalDeClientes)} clientes`}
        vazio="Nenhum cliente neste filtro."
        acoes={
          <Botao
            variante="secundario"
            disabled={exportacao.gerando}
            aria-busy={exportacao.gerando}
            onClick={() => {
              exportacao.exportar({
                origem: carteira.origem,
                nome: nomeDaPlanilhaDaGestao('carteira-da-regiao', carteira.regiao),
                abas: () => abasDaPlanilhaDaCarteira(carteira, filtro),
              });
            }}
          >
            Exportar
          </Botao>
        }
      />
      {exportacao.aviso}
      <p className="text-[13px] leading-5 text-muted-foreground">
        Gestor e diretoria veem a nota completa, com satisfação (D-643); o consultor vê a mesma carteira sem a
        satisfação. "Cliente em risco" = saúde baixa + renovação próxima (D-624).
      </p>
    </>
  );
}

export function TelaCarteiraDaRegiao() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeituraDaGestao(exemplos.gestao.lerCarteiraDaRegiao);
  const topo = topoDaLeitura(leitura.situacao);
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo={topo.sobretitulo}
        origem={topo.origem}
        titulo="Carteira da região"
        acao={<LinkDeAcaoPrincipal para={CAMINHOS_DA_MAXIMA.distribuir}>Distribuir carteira</LinkDeAcaoPrincipal>}
      />
      <AbasDaHome />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a carteira…">
        {(carteira) => <ConteudoDaCarteira carteira={carteira} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
