import type { CategoriaAnimal } from '@central/dominio';
import { BarraDoDocumento, Botao } from '@central/ui';
import { useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { BotaoExportar } from '../componentes/BotaoExportar.tsx';
import { HistoricoDoPan } from '../componentes/HistoricoDoPan.tsx';
import { categoriasDoPan } from '../componentes/GradeDoPan.tsx';
import { ImpactoDaVersao } from '../componentes/ImpactoDaVersao.tsx';
import { PainelDaCelula } from '../componentes/PainelDaCelula.tsx';
import { PendenciasParaPublicar } from '../componentes/PendenciasParaPublicar.tsx';
import { ResumoDaPublicacao } from '../componentes/ResumoDaPublicacao.tsx';
import type { AcoesDoPan, PanCarregado } from '../dados/usePanDaFazenda.ts';
import { chaveDoAlvo, type AlvoDaGrade, type PosicaoNaGrade } from '../entrada.ts';
import { listarPendencias, motivoParaNaoPublicar } from '../pendencias.ts';
import { formatarInteiro, mensagemDaFalha } from '../textos.ts';
import { useEdicaoDaGrade } from './useEdicaoDaGrade.ts';
import { GradeDaTela } from './GradeDaTela.tsx';
import { usePublicacaoDoPan } from './usePublicacaoDoPan.ts';

type PropsDoEditor = {
  readonly ano: number;
  readonly pan: PanCarregado;
  readonly acoes: AcoesDoPan;
  readonly mesesDasAguas: ReadonlySet<number>;
};

function focarCelula(grade: HTMLElement | null, alvo: AlvoDaGrade): 'focou' | 'fora_da_tela' {
  const campo = grade?.querySelector<HTMLInputElement>(`[data-alvo="${chaveDoAlvo(alvo)}"]`);
  campo?.focus();
  return campo === undefined || campo === null ? 'fora_da_tela' : 'focou';
}

function BarraDaGrade({
  pan,
  ano,
  nomeDoSuplemento,
}: Pick<PropsDoEditor, 'pan' | 'ano'> & { readonly nomeDoSuplemento: (id: string) => string }) {
  const cabecas = pan.rebanhoDeHoje.reduce((soma, { cabecas: daCategoria }) => soma + daCategoria, 0);
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
      <p className="font-body text-sm leading-5 text-foreground">
        <span className="font-semibold">{`${String(pan.rebanhoDeHoje.length)} categorias · ${formatarInteiro(cabecas)} cab hoje`}</span>
        <span className="text-muted-foreground">
          {' '}
          · Cabeças planejadas vêm do rebanho de hoje (lotes ativos). Ajuste mês a mês.
        </span>
      </p>
      <div className="flex items-center gap-4">
        <p className="font-body text-[13px] leading-4 text-muted-foreground">{`kg e custo com dias reais do mês · ${String(ano)}`}</p>
        <BotaoExportar resumo={pan.resumo} nomeDoSuplemento={nomeDoSuplemento} />
      </div>
    </div>
  );
}

function useEditorDoPan(
  { ano, pan, acoes }: Omit<PropsDoEditor, 'mesesDasAguas'>,
  grade: RefObject<HTMLDivElement | null>,
) {
  const { resumo } = pan;
  const [selecionada, setSelecionada] = useState<PosicaoNaGrade | undefined>(undefined);
  const [historico, setHistorico] = useState<'aberto' | 'fechado'>('fechado');
  const categorias = categoriasDoPan(resumo);
  const [categoriaNoCelular, setCategoriaNoCelular] = useState<CategoriaAnimal | undefined>(categorias[0]);
  const edicao = useEdicaoDaGrade({ versao: resumo.versao, categorias, acoes });
  const publicacao = usePublicacaoDoPan({ ano, resumo, acoes, avisar: edicao.setAviso });
  const nomes = new Map(pan.suplementos.map(({ id, nome }) => [id, nome]));
  const selecionar = (alvo: AlvoDaGrade) => {
    setSelecionada({ categoria: alvo.categoria, mes: alvo.mes });
  };
  const eventos = {
    aoConfirmar: (alvo: AlvoDaGrade, texto: string) => void edicao.informar(alvo, texto),
    aoFocar: selecionar,
    aoColar: (alvo: AlvoDaGrade, texto: string) => void edicao.colar(alvo, texto),
    aoAvancar: (alvo: AlvoDaGrade, passo: 1 | -1) => {
      const proxima = categorias[categorias.indexOf(alvo.categoria) + passo];
      if (proxima !== undefined) focarCelula(grade.current, { ...alvo, categoria: proxima });
    },
  };
  return {
    selecionada,
    categorias,
    categoriaNoCelular: categoriaNoCelular ?? categorias[0],
    setCategoriaNoCelular,
    historico,
    setHistorico,
    edicao,
    publicacao,
    eventos,
    nomeDoSuplemento: (id: string) => nomes.get(id) ?? id,
    pendencias: listarPendencias(resumo.versao, resumo.pendencias, [...edicao.invalidas.values()]),
    irPara: (alvo: AlvoDaGrade) => {
      selecionar(alvo);
      setCategoriaNoCelular(alvo.categoria);
      if (focarCelula(grade.current, alvo) === 'fora_da_tela') {
        requestAnimationFrame(() => {
          focarCelula(grade.current, alvo);
        });
      }
    },
  };
}

type Editor = ReturnType<typeof useEditorDoPan>;

function PaineisDoEditor({ pan, editor }: { readonly pan: PanCarregado; readonly editor: Editor }) {
  const { resumo } = pan;
  const { edicao } = editor;
  return (
    <div className="flex flex-wrap items-start gap-4">
      <PendenciasParaPublicar
        pendencias={editor.pendencias}
        suplementos={resumo.versao.suplementos}
        nomeDoSuplemento={editor.nomeDoSuplemento}
        aoIrParaACelula={editor.irPara}
      />
      <PainelDaCelula
        selecionada={editor.selecionada}
        resumo={resumo}
        suplementos={pan.suplementos}
        rebanhoDeHoje={pan.rebanhoDeHoje}
        eventos={{
          aoMudarCabecas: (alvo, texto) => void edicao.informar({ linha: 'cabecas', ...alvo }, texto),
          aoMudarConsumo: (alvo, texto) => void edicao.informar({ linha: 'plano', ...alvo }, texto),
          aoEscolherSuplemento: (alvo, escolha) => void edicao.escolherSuplemento(alvo, escolha),
        }}
      />
      <ImpactoDaVersao
        resumo={resumo}
        proximaVersao={(resumo.versaoPublicada ?? 0) + 1}
        nomeDoSuplemento={editor.nomeDoSuplemento}
        pendencias={editor.pendencias.length}
        aoVerResumo={editor.publicacao.abrir}
      />
    </div>
  );
}

function BarraDoPan({ ano, pan, editor }: Pick<PropsDoEditor, 'ano' | 'pan'> & { readonly editor: Editor }) {
  const { resumo } = pan;
  const semRascunho = resumo.conteudo === 'versao_vigente' ? 'Sem alterações para publicar' : undefined;
  const primeiro = resumo.versaoPublicada === null;
  return (
    <BarraDoDocumento
      documento={`PAN ${String(ano)}`}
      alteracoes={resumo.alteracoes.length}
      versaoBase={resumo.versaoPublicada}
      detalheDaBase={primeiro ? 'primeiro PAN da fazenda · cab do rebanho de hoje' : 'cab do rebanho de hoje'}
      motivoParaNaoPublicar={motivoParaNaoPublicar(editor.pendencias) ?? semRascunho}
      acoes={
        <>
          <Botao
            variante="texto"
            className="text-[13px] leading-4"
            onClick={() => {
              editor.setHistorico('aberto');
            }}
          >
            Histórico e versões
          </Botao>
          {resumo.versaoPublicada === null ? null : (
            <Link
              to={`entrega?ano=${String(ano)}&versao=${String(resumo.versaoPublicada)}`}
              className="inline-flex h-10 shrink-0 items-center border border-input bg-card px-3.5 font-body text-sm leading-4.5 font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:border-foreground hover:bg-secondary"
            >
              {`Entregar v${String(resumo.versaoPublicada)}`}
            </Link>
          )}
        </>
      }
      acaoEmAndamento={editor.publicacao.publicando === 'sim' ? 'publicando' : 'nenhuma'}
      aoSalvar={() => {
        editor.edicao.setAviso('Rascunho salvo: cada alteração já fica guardada no rascunho.');
      }}
      aoPublicar={editor.publicacao.abrir}
    />
  );
}

export function EditorDoPan({ ano, pan, acoes, mesesDasAguas }: PropsDoEditor) {
  const grade = useRef<HTMLDivElement>(null);
  const editor = useEditorDoPan({ ano, pan, acoes }, grade);
  const { resumo } = pan;
  const { edicao, publicacao } = editor;
  return (
    <div className="flex flex-col">
      <BarraDoPan ano={ano} pan={pan} editor={editor} />
      <div className="flex flex-col gap-4 px-4 pt-6 pb-12 md:px-12">
        {edicao.aviso === undefined ? null : (
          <p
            role="status"
            className="border-l-3 border-status-info bg-status-info-soft px-3 py-2 font-body text-[13px] leading-[18px] text-foreground"
          >
            {edicao.aviso}
          </p>
        )}
        <BarraDaGrade pan={pan} ano={ano} nomeDoSuplemento={editor.nomeDoSuplemento} />
        <div ref={grade}>
          <GradeDaTela
            pan={pan}
            mesesDasAguas={mesesDasAguas}
            invalidas={new Map([...edicao.invalidas].map(([chave, [, invalida]]) => [chave, invalida]))}
            pendencias={editor.pendencias}
            celular={{
              categorias: editor.categorias,
              categoria: editor.categoriaNoCelular,
              aoTrocarCategoria: editor.setCategoriaNoCelular,
            }}
            nomeDoSuplemento={editor.nomeDoSuplemento}
            eventos={editor.eventos}
          />
        </div>
        <PaineisDoEditor pan={pan} editor={editor} />
      </div>
      {publicacao.aberto === 'sim' ? (
        <ResumoDaPublicacao
          ano={ano}
          resumo={resumo}
          nomeDoSuplemento={editor.nomeDoSuplemento}
          publicando={publicacao.publicando}
          erro={publicacao.erro === undefined ? undefined : mensagemDaFalha(publicacao.erro)}
          aoVoltar={publicacao.fechar}
          aoPublicar={publicacao.publicar}
        />
      ) : null}
      {editor.historico === 'aberto' ? (
        <HistoricoDoPan
          ano={ano}
          resumo={resumo}
          aoFechar={() => {
            editor.setHistorico('fechado');
          }}
        />
      ) : null}
    </div>
  );
}
