import type { DadosDaDietaDaTelaDeNutricao, SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { Cartao, FiltroPorChips, PaginaDaAba, TabelaDeLeitura, useDadosDaTela } from '../../cliente/index.ts';
import { diasDoGiro, necessidadeDoGiro } from '../componentes/calculosDaDieta.ts';
import { decimal } from '../componentes/formatar.ts';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-223' as const;

type FaseDaDieta = SistemaDaDietaDaTelaDeNutricao['fases'][number];

function TabelaDasFases(props: { readonly sistema: SistemaDaDietaDaTelaDeNutricao }) {
  const { sistema } = props;
  return (
    <TabelaDeLeitura<FaseDaDieta>
      rotulo={`Fases de ${sistema.nome}`}
      chaveDaLinha={(fase) => fase.nome}
      vazio="Nenhuma fase cadastrada neste sistema."
      linhas={sistema.fases}
      colunas={[
        { id: 'fase', titulo: 'Fase', tipo: 'texto', celula: (fase) => fase.nome },
        { id: 'dias', titulo: 'Dias', tipo: 'numero', celula: (fase) => fase.dias },
        {
          id: 'kg',
          titulo: 'kg/cab/dia',
          tipo: 'numero',
          celula: (fase) => decimal(fase.kgPorCabecaDia, 1),
        },
        ...sistema.ingredientes.map((ingrediente) => ({
          id: ingrediente,
          titulo: `${ingrediente} (%)`,
          tipo: 'numero' as const,
          celula: (fase: FaseDaDieta) => {
            const pct = fase.composicaoPct[ingrediente];
            return pct === undefined ? '—' : decimal(pct, 0);
          },
        })),
      ]}
    />
  );
}

function NecessidadeDoGiro(props: { readonly sistema: SistemaDaDietaDaTelaDeNutricao; readonly fazendaId: string }) {
  const { sistema } = props;
  return (
    <Cartao
      titulo="Necessidade do próximo giro"
      acao={
        <Link
          className="text-sm font-medium text-primary hover:underline"
          to={enderecoDaFazenda(props.fazendaId, 'projecao-de-insumos')}
        >
          Projeção de insumos →
        </Link>
      }
    >
      <p className="text-sm leading-5 text-muted-foreground">
        {sistema.origemDasEntradas} · {sistema.periodo} · {diasDoGiro(sistema)} dias
      </p>
      <ul className="flex flex-col">
        {necessidadeDoGiro(sistema).map(({ ingrediente, toneladas }) => {
          const prazo = sistema.comprarAte[ingrediente];
          return (
            <li
              key={ingrediente}
              className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border py-2 first:border-t-0"
            >
              <span className="text-sm leading-5 text-foreground">{ingrediente}</span>
              <span className="flex items-baseline gap-2">
                {prazo === undefined ? null : (
                  <span className="rounded-[3px] bg-status-warning-soft px-2 py-0.5 text-xs font-semibold text-status-warning">
                    Comprar até {prazo}
                  </span>
                )}
                <span className="text-sm font-semibold text-foreground tabular-nums">{decimal(toneladas, 1)}</span>
                <span className="text-xs text-muted-foreground">t</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}

function Dieta(props: { readonly conteudo: DadosDaDietaDaTelaDeNutricao; readonly fazendaId: string }) {
  const { sistemas } = props.conteudo;
  const [sistemaId, setSistemaId] = useState(sistemas[0]?.id ?? '');
  const sistema = sistemas.find((item) => item.id === sistemaId);
  if (sistema === undefined) {
    return (
      <Cartao>
        <p className="font-display text-2xl leading-[30px] font-semibold text-foreground">
          Nenhum sistema de terminação
        </p>
        <p className="text-sm leading-5 text-muted-foreground">
          Cadastre o confinamento ou o TIP em Cadastro › Estrutura para planejar a dieta.
        </p>
        <Link
          className="text-sm font-medium text-primary hover:underline"
          to={enderecoDaFazenda(props.fazendaId, 'estrutura')}
        >
          Ir para Estrutura →
        </Link>
      </Cartao>
    );
  }
  return (
    <>
      <FiltroPorChips
        rotulo="Sistema de terminação"
        valor={sistema.id}
        aoMudar={setSistemaId}
        opcoes={sistemas.map((item) => ({ valor: item.id, rotulo: `${item.nome} · ${item.descricao}` }))}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <Cartao titulo={`Fases · ${sistema.nome}`}>
          <TabelaDasFases sistema={sistema} />
        </Cartao>
        <NecessidadeDoGiro sistema={sistema} fazendaId={props.fazendaId} />
      </div>
    </>
  );
}

export function TelaDietaPlanejada() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.dietaPlanejada);
  const { aviso, simular } = useSimulacao();
  return (
    <PaginaDaAba
      sobretitulo="T-223"
      titulo="Dieta planejada"
      descricao="Sistema × fase → kg/cab/dia e composição (D-122)."
      leitura={leitura}
      acoes={<Botao onClick={simular}>Salvar dieta</Botao>}
    >
      {(conteudo) => (
        <>
          <Dieta conteudo={conteudo} fazendaId={leitura.fazendaId} />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
