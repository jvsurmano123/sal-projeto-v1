import { Botao, TabelaDensa } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { CAMINHOS_DA_MAXIMA, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Filtros, GradeDeNumeros, Numero, type TomDoNumero } from '../../comum';
import { AbasDaHome } from '../componentes/AbasDaHome.tsx';
import { nomeDaPlanilhaDaGestao } from '../componentes/celulasDaPlanilha.ts';
import { GavetaDoConsultor } from '../componentes/GavetaDoConsultor.tsx';
import { abasDaPlanilhaDaEquipe } from '../componentes/planilhaDaEquipe.ts';
import { useExportacaoDaGestao } from '../componentes/useExportacaoDaGestao.tsx';
import {
  colunasDaEquipe,
  filtrarEquipe,
  totalDaEquipe,
  totalDosIndicadores,
  type FiltroDaEquipe,
} from '../componentes/colunasDaEquipe.tsx';
import { NumeroSemBase } from '../componentes/SemBase.tsx';
import { topoDaLeitura } from '../componentes/topoDaLeitura.ts';
import { LinkDeAcaoPrincipal } from '../componentes/LinkDeAcaoPrincipal.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import type { ConsultorDaEquipe, EquipeDeExemplo } from '../tipos.ts';
import { useLeituraDaGestao } from '../componentes/useLeituraDaGestao.ts';

export const prancheta = 'T-300' as const;

const FILTROS = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'acima', rotulo: 'Acima da capacidade' },
  { valor: 'vermelho', rotulo: 'Com cliente no vermelho' },
  { valor: 'atrasadas', rotulo: 'Visitas atrasadas' },
] as const;

function NumeroDaEquipe(props: {
  readonly rotulo: string;
  readonly valor: string | null;
  readonly detalhe: string;
  readonly tom: TomDoNumero;
}) {
  if (props.valor === null) return <NumeroSemBase rotulo={props.rotulo} detalhe={props.detalhe} />;
  return <Numero rotulo={props.rotulo} valor={props.valor} detalhe={props.detalhe} tom={props.tom} />;
}

function textoOuNulo(valor: number | null, texto: (numero: number) => string) {
  return valor === null ? null : texto(valor);
}

function detalheDasEntregas(
  equipe: EquipeDeExemplo,
  total: { readonly emDia: number | null; readonly previstas: number | null; readonly vencidas: number | null },
): string {
  if (equipe.entregasPercentual === null) {
    if (total.previstas === 0) return 'Nenhuma entrega prevista no mês';
    return total.vencidas === 0
      ? `Nenhuma entrega vencida no mês · ${String(total.previstas ?? 0)} previstas`
      : 'Entregas ainda não lidas do banco';
  }
  const contagem = `${String(total.emDia ?? 0)} de ${String(total.vencidas ?? 0)} vencidas · ${String(total.previstas ?? 0)} previstas`;
  return equipe.entregasAlvo === null
    ? `${contagem} · alvo sem base`
    : `Na meta · ${contagem} · alvo ${String(equipe.entregasAlvo)}%`;
}

function Indicadores({ equipe }: { readonly equipe: EquipeDeExemplo }) {
  const total = totalDosIndicadores(equipe.consultores);
  return (
    <GradeDeNumeros>
      <Numero
        rotulo={total.contratadas === null ? 'Visitas feitas no mês' : 'Visitas feitas × contratadas'}
        valor={
          total.contratadas === null
            ? String(total.feitas)
            : `${String(total.feitas)} de ${total.contratadas.toLocaleString('pt-BR')}`
        }
        detalhe={
          equipe.visitasAtrasadas === 0
            ? 'Nenhuma visita atrasada'
            : `Atenção · ${String(equipe.visitasAtrasadas)} visitas atrasadas`
        }
        tom={equipe.visitasAtrasadas > 0 ? 'warning' : 'ok'}
      />
      <NumeroDaEquipe
        rotulo="Entregas em dia"
        valor={textoOuNulo(equipe.entregasPercentual, (n) => `${String(n)}%`)}
        detalhe={detalheDasEntregas(equipe, total)}
        tom={equipe.entregasAlvo === null ? 'neutro' : 'ok'}
      />
      <NumeroDaEquipe
        rotulo="Clientes no vermelho"
        valor={textoOuNulo(equipe.clientesNoVermelho, String)}
        detalhe={`${String(equipe.renovacoesEm60Dias)} com renovação em 60 dias`}
        tom="danger"
      />
      <NumeroDaEquipe
        rotulo="Carga média da equipe"
        valor={textoOuNulo(equipe.cargaMedia, (n) => `${String(n)}%`)}
        detalhe={
          equipe.consultoresAcimaDaCapacidade === null
            ? 'Horas e capacidade ainda sem registro'
            : `${String(equipe.consultoresAcimaDaCapacidade)} consultor acima de 100%`
        }
        tom="ok"
      />
    </GradeDeNumeros>
  );
}

function ConteudoDaEquipe({ equipe, aoGravar }: { readonly equipe: EquipeDeExemplo; readonly aoGravar: () => void }) {
  const [filtro, setFiltro] = useState<FiltroDaEquipe>('todos');
  const [aberto, setAberto] = useState<ConsultorDaEquipe | null>(null);
  const exportacao = useExportacaoDaGestao();
  const linhas = filtrarEquipe(equipe.consultores, filtro);
  return (
    <>
      <Indicadores equipe={equipe} />
      <Filtros rotulo="Filtrar consultores" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <TabelaDensa
        rotulo="Consultores da equipe"
        colunas={colunasDaEquipe(setAberto)}
        linhas={linhas}
        chaveDaLinha={({ id }) => id}
        busca={{ rotulo: 'Buscar consultor', textoDaLinha: ({ nome }) => nome }}
        contador={(visiveis) => `${String(visiveis.length)} consultores · ${String(equipe.clientes)} clientes`}
        vazio="Nenhum consultor neste filtro."
        total={(visiveis) => totalDaEquipe(visiveis)}
        acoes={
          <Botao
            variante="secundario"
            disabled={exportacao.gerando}
            aria-busy={exportacao.gerando}
            onClick={() => {
              exportacao.exportar({
                origem: equipe.origem,
                nome: nomeDaPlanilhaDaGestao('equipe', equipe.periodo),
                abas: () => abasDaPlanilhaDaEquipe(equipe, filtro),
              });
            }}
          >
            Exportar
          </Botao>
        }
      />
      {exportacao.aviso}
      <p className="text-[13px] leading-5 text-muted-foreground">
        Clicar no nome abre a gaveta do consultor. Horas = visitas + escritório estimado. O gestor só vê, comenta e
        aprova: não edita planos dos clientes (D-338). Gestor vê só a região dele (D-050, D-867).
      </p>
      {aberto === null ? null : (
        <GavetaDoConsultor
          consultor={aberto}
          aoFechar={() => {
            setAberto(null);
          }}
          aoGravar={equipe.origem === 'banco' ? aoGravar : undefined}
        />
      )}
    </>
  );
}

export function TelaEquipe() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeituraDaGestao(exemplos.gestao.lerEquipe);
  const topo = topoDaLeitura(leitura.situacao, ({ periodo }) => ` · ${periodo}`);
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo={topo.sobretitulo}
        origem={topo.origem}
        titulo="Equipe"
        acao={<LinkDeAcaoPrincipal para={CAMINHOS_DA_MAXIMA.distribuir}>Distribuir carteira</LinkDeAcaoPrincipal>}
      />
      <AbasDaHome />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a equipe…">
        {(equipe) => <ConteudoDaEquipe equipe={equipe} aoGravar={leitura.atualizar} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
