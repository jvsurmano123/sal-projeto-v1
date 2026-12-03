import type { DadosDaDietaDaTelaDeNutricao, SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { Cartao, ChipDeFiltro, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { necessidadeDoGiro } from '../componentes/calculosDaDieta.ts';
import { decimal } from '../componentes/formatar.ts';
import { TabelaDasFases } from '../componentes/TabelaDasFases.tsx';

export const prancheta = 'T-223' as const;

const LINK = 'text-sm leading-5 font-medium text-primary hover:underline';

function NecessidadeDoGiro(props: { readonly sistema: SistemaDaDietaDaTelaDeNutricao; readonly fazendaId: string }) {
  const { sistema } = props;
  return (
    <Cartao titulo={`Necessidade · próximo giro (${sistema.periodo})`}>
      <p className="-mt-3 text-[13px] leading-[18px] text-muted-foreground">{sistema.origemDasEntradas}</p>
      <ul className="flex flex-col">
        {necessidadeDoGiro(sistema).map(({ ingrediente, toneladas }) => {
          const prazo = sistema.comprarAte[ingrediente];
          return (
            <li
              key={ingrediente}
              className="flex items-baseline justify-between gap-3 border-b border-border py-2 text-sm leading-5 text-foreground"
            >
              <span>{ingrediente}</span>
              <span className="tabular-nums">
                {decimal(toneladas, 0)} t{prazo === undefined ? '' : ` · comprar até ${prazo}`}
              </span>
            </li>
          );
        })}
      </ul>
      <Link className={LINK} to={enderecoDaFazenda(props.fazendaId, 'projecao-de-insumos')}>
        Abrir projeção de insumos (Estoque) →
      </Link>
    </Cartao>
  );
}

function SemSistema(props: { readonly fazendaId: string }) {
  return (
    <Cartao>
      <h3 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
        Nenhum sistema de terminação
      </h3>
      <p className="text-sm leading-5 text-muted-foreground">
        Cadastre o confinamento ou o TIP na estrutura da fazenda para planejar a dieta.
      </p>
      <Link className={LINK} to={enderecoDaFazenda(props.fazendaId, 'estrutura')}>
        Cadastrar sistema →
      </Link>
    </Cartao>
  );
}

function Dieta(props: { readonly conteudo: DadosDaDietaDaTelaDeNutricao; readonly fazendaId: string }) {
  const { sistemas } = props.conteudo;
  const [sistemaId, setSistemaId] = useState(sistemas[0]?.id ?? '');
  const sistema = sistemas.find((item) => item.id === sistemaId);
  if (sistema === undefined) return <SemSistema fazendaId={props.fazendaId} />;
  return (
    <>
      <div role="group" aria-label="Sistema de terminação" className="flex flex-wrap gap-2">
        {sistemas.map((item) => (
          <ChipDeFiltro
            key={item.id}
            ativo={item.id === sistema.id ? 'sim' : 'nao'}
            aoClicar={() => {
              setSistemaId(item.id);
            }}
          >
            {item.nome} · {item.descricao}
          </ChipDeFiltro>
        ))}
        <Link
          to={enderecoDaFazenda(props.fazendaId, 'estrutura')}
          className="inline-flex h-11 items-center rounded-[3px] border border-dashed border-input px-3 text-[13px] leading-4 font-medium text-foreground hover:bg-secondary lg:h-8"
        >
          + Sistema (Cadastro)
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        <TabelaDasFases sistema={sistema} />
        <NecessidadeDoGiro sistema={sistema} fazendaId={props.fazendaId} />
      </div>
    </>
  );
}

export function TelaDietaPlanejada() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.dietaPlanejada);
  return (
    <PaginaDaAba
      titulo="Dieta planejada"
      descricao="Serve só para projetar a compra de insumos, cruzada com as entradas do Plano Tático (D-122). A mistura do dia a dia continua no MaxSync."
      leitura={leitura}
    >
      {(conteudo) => <Dieta conteudo={conteudo} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
