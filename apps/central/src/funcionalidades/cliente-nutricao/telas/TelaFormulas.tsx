import type {
  DadosDasFormulasDaTelaDeNutricao,
  LoteDaFazendaDaTelaDeNutricao,
  SuplementoDaTelaDeNutricao,
} from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { DialogoEscolherLotes } from '../componentes/DialogoEscolherLotes.tsx';
import { DialogoExcluirSuplemento } from '../componentes/DialogoExcluirSuplemento.tsx';
import { ListaDeSuplementos, NovoSuplemento } from '../componentes/ListaDeSuplementos.tsx';
import { PainelDaFormula, PainelDaPrimeiraFormula } from '../componentes/PainelDaFormula.tsx';
import { useEdicaoDaFormula, type EdicaoDaFormula } from '../dados/useEdicaoDaFormula.ts';

export const prancheta = 'T-222' as const;

function lotesIniciais(
  suplemento: SuplementoDaTelaDeNutricao | undefined,
  lotesDaFazenda: readonly LoteDaFazendaDaTelaDeNutricao[],
): ReadonlyArray<string> {
  if (suplemento === undefined) return [];
  return lotesDaFazenda.filter((lote) => suplemento.lotes.includes(lote.nome)).map((lote) => lote.id);
}

function CorpoDaFormula(props: {
  readonly conteudo: DadosDasFormulasDaTelaDeNutricao;
  readonly edicao: EdicaoDaFormula;
  readonly paraEstoque: string;
}) {
  const { conteudo, edicao, paraEstoque } = props;
  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_520px] lg:items-start">
        <div className="flex flex-col gap-5">
          <NovoSuplemento
            consumoPadrao={conteudo.consumoPadraoGramas}
            lotesDaFazenda={conteudo.lotesDaFazenda}
            lotesIniciais={lotesIniciais(edicao.selecionado, conteudo.lotesDaFazenda)}
            gravando={edicao.formula.gravando}
            aoCriar={(pedido) => {
              void edicao.criar(pedido);
            }}
          />
          <ListaDeSuplementos
            suplementos={conteudo.suplementos}
            selecionadoId={edicao.selecionado?.id ?? ''}
            aoSelecionar={edicao.selecionar}
            aoExcluir={edicao.pedirExclusao}
          />
        </div>
        {edicao.selecionado === undefined ? (
          <PainelDaPrimeiraFormula
            linhas={edicao.linhas}
            candidatos={edicao.candidatos}
            paraEstoque={paraEstoque}
            aoMudar={edicao.mudar}
            aoAdicionar={edicao.adicionar}
            aoRemover={edicao.remover}
          />
        ) : (
          <PainelDaFormula
            key={edicao.selecionado.id}
            suplemento={edicao.selecionado}
            linhas={edicao.linhas}
            candidatos={edicao.candidatos}
            gravando={edicao.formula.gravando}
            aoMudar={edicao.mudar}
            aoAdicionar={edicao.adicionar}
            aoCancelar={edicao.cancelar}
            aoSalvar={() => {
              void edicao.salvar();
            }}
            aoEscolherLotes={edicao.pedirLotes}
          />
        )}
      </div>
      {edicao.erro === null ? null : (
        <p role="alert" className="text-sm leading-5 font-medium text-destructive">
          {edicao.erro}
        </p>
      )}
    </>
  );
}

function DialogosDaFormula(props: {
  readonly conteudo: DadosDasFormulasDaTelaDeNutricao;
  readonly edicao: EdicaoDaFormula;
}) {
  const { edicao } = props;
  return (
    <>
      {edicao.excluindo === undefined ? null : (
        <DialogoExcluirSuplemento
          suplemento={edicao.excluindo}
          gravando={edicao.formula.gravando}
          erro={edicao.formula.erro}
          aoFechar={edicao.fecharExclusao}
          aoConfirmar={edicao.excluir}
        />
      )}
      {edicao.escolhendoLotes === undefined ? null : (
        <DialogoEscolherLotes
          suplemento={edicao.escolhendoLotes}
          lotesDaFazenda={props.conteudo.lotesDaFazenda}
          gravando={edicao.formula.gravando}
          erro={edicao.formula.erro}
          aoFechar={edicao.fecharLotes}
          aoConfirmar={edicao.confirmarLotes}
        />
      )}
    </>
  );
}

function Introducao(props: { readonly fazendaId: string }) {
  return (
    <p className="text-sm leading-5 text-muted-foreground">
      As fórmulas são da fazenda; o núcleo Máxima entra como ingrediente do catálogo (D-084). Batidas:{' '}
      <Botao
        variante="texto"
        className="inline-flex h-auto"
        disabled
        title="A fabricação de batidas ainda não tem tela na Central."
      >
        Fabricação →
      </Botao>{' '}
      · Saldos:{' '}
      <Link className="text-primary hover:underline" to={enderecoDaFazenda(props.fazendaId, 'saldos')}>
        Estoque →
      </Link>
    </p>
  );
}

function Formulas(props: {
  readonly conteudo: DadosDasFormulasDaTelaDeNutricao;
  readonly fazendaId: string;
  readonly aoAtualizar: () => void;
}) {
  const edicao = useEdicaoDaFormula(props.conteudo, props.fazendaId, props.aoAtualizar);
  return (
    <>
      <Introducao fazendaId={props.fazendaId} />
      <CorpoDaFormula
        conteudo={props.conteudo}
        edicao={edicao}
        paraEstoque={enderecoDaFazenda(props.fazendaId, 'saldos')}
      />
      <DialogosDaFormula conteudo={props.conteudo} edicao={edicao} />
    </>
  );
}

export function TelaFormulas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.formulas);
  return (
    <PaginaDaAba titulo="Suplementos e fórmulas" leitura={leitura}>
      {(conteudo) => <Formulas conteudo={conteudo} fazendaId={leitura.fazendaId} aoAtualizar={leitura.tentarDeNovo} />}
    </PaginaDaAba>
  );
}
