import type { DadosDasFormulasDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { DialogoExcluirSuplemento } from '../componentes/DialogoExcluirSuplemento.tsx';
import { ListaDeSuplementos, NovoSuplemento } from '../componentes/ListaDeSuplementos.tsx';
import { PainelDaFormula, type LinhaDaFormula } from '../componentes/PainelDaFormula.tsx';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-222' as const;

type Edicoes = Readonly<Record<string, readonly LinhaDaFormula[]>>;

function Formulas(props: { readonly dados: DadosDasFormulasDaTelaDeNutricao; readonly fazendaId: string }) {
  const { dados } = props;
  const [selecionadoId, setSelecionadoId] = useState(dados.suplementos[1]?.id ?? dados.suplementos[0]?.id ?? '');
  const [edicoes, setEdicoes] = useState<Edicoes>({});
  const [excluindo, setExcluindo] = useState<SuplementoDaTelaDeNutricao>();
  const { aviso, simular } = useSimulacao();
  const selecionado = dados.suplementos.find((suplemento) => suplemento.id === selecionadoId);
  const linhas = selecionado === undefined ? [] : (edicoes[selecionado.id] ?? selecionado.ingredientes);
  const definir = (novas: readonly LinhaDaFormula[]) => {
    if (selecionado !== undefined) setEdicoes((atuais) => ({ ...atuais, [selecionado.id]: novas }));
  };
  const todos = new Map(dados.suplementos.flatMap((s) => s.ingredientes.map((i) => [i.nome, i.origem] as const)));
  const candidatos = [...todos.keys()].filter((nome) => !linhas.some((linha) => linha.nome === nome));
  return (
    <>
      <p className="text-sm leading-5 text-muted-foreground">
        As fórmulas são da fazenda; o núcleo Máxima entra como ingrediente do catálogo (D-084). Batidas:{' '}
        <Botao variante="texto" className="inline-flex h-auto" onClick={simular}>
          Fabricação →
        </Botao>{' '}
        · Saldos:{' '}
        <Link className="text-primary hover:underline" to={enderecoDaFazenda(props.fazendaId, 'saldos')}>
          Estoque →
        </Link>
      </p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_520px] lg:items-start">
        <div className="flex flex-col gap-5">
          <NovoSuplemento consumoPadrao={dados.consumoPadraoGramas} aoCriar={simular} />
          <ListaDeSuplementos
            suplementos={dados.suplementos}
            selecionadoId={selecionadoId}
            aoSelecionar={setSelecionadoId}
            aoExcluir={setExcluindo}
          />
        </div>
        {selecionado === undefined ? null : (
          <PainelDaFormula
            key={selecionado.id}
            suplemento={selecionado}
            linhas={linhas}
            candidatos={candidatos}
            aoMudar={(nome, kgPorT) => {
              definir(linhas.map((linha) => (linha.nome === nome ? { ...linha, kgPorT } : linha)));
            }}
            aoAdicionar={(nome) => {
              definir([...linhas, { nome, origem: todos.get(nome) ?? 'estoque', kgPorT: 0 }]);
            }}
            aoCancelar={() => {
              definir(selecionado.ingredientes);
            }}
            aoSalvar={simular}
            aoEscolherLotes={simular}
          />
        )}
      </div>
      {aviso}
      {excluindo === undefined ? null : (
        <DialogoExcluirSuplemento
          suplemento={excluindo}
          aoFechar={() => {
            setExcluindo(undefined);
          }}
          aoConfirmar={simular}
        />
      )}
    </>
  );
}

export function TelaFormulas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.formulas);
  return (
    <PaginaDaAba titulo="Suplementos e fórmulas" leitura={leitura}>
      {(dados) => <Formulas dados={dados} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
