import type { DadosDasConfiguracoesDaTelaDeCadastro } from '@central/aplicacao';
import { Botao, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { ListaDeRacas } from '../componentes/ListaDeRacas.tsx';
import { OndeAparecem } from '../componentes/OndeAparecem.tsx';
import { erroDaCapacidade, erroDoPeso } from '../componentes/validacaoDasConfiguracoes.ts';

export const prancheta = 'T-284' as const;

function CamposDeQuantidade(props: {
  readonly peso: string;
  readonly capacidade: string;
  readonly erroPeso: string | undefined;
  readonly erroCapacidade: string | undefined;
  readonly aoMudarPeso: (valor: string) => void;
  readonly aoMudarCapacidade: (valor: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <NumeroComUnidade
          rotulo="Peso padrão do saco"
          unidade="kg"
          inputMode="decimal"
          value={props.peso}
          erro={props.erroPeso}
          onChange={(evento) => {
            props.aoMudarPeso(evento.target.value);
          }}
        />
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          Converte sacos em kg na distribuição e no romaneio.
        </p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <NumeroComUnidade
          rotulo="Capacidade do veículo"
          unidade="sacos"
          inputMode="numeric"
          value={props.capacidade}
          erro={props.erroCapacidade}
          onChange={(evento) => {
            props.aoMudarCapacidade(evento.target.value);
          }}
        />
      </div>
    </div>
  );
}

function Formulario({ conteudo }: { readonly conteudo: DadosDasConfiguracoesDaTelaDeCadastro }) {
  const [peso, setPeso] = useState(String(conteudo.pesoDoSacoKg).replace('.', ','));
  const [capacidade, setCapacidade] = useState(String(conteudo.capacidadeDoVeiculoSacos));
  const [racas, setRacas] = useState(conteudo.racas);
  const [mostrarErros, setMostrarErros] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  const erroPeso = mostrarErros === 'sim' ? erroDoPeso(peso) : undefined;
  const erroCapacidade = mostrarErros === 'sim' ? erroDaCapacidade(capacidade) : undefined;
  const salvar = () => {
    setMostrarErros('sim');
    if (erroDoPeso(peso) === undefined && erroDaCapacidade(capacidade) === undefined) simular();
  };
  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      <form
        aria-label="Configurações da fazenda"
        className="flex w-full flex-col gap-4 border border-border bg-card p-4 lg:w-[560px] lg:shrink-0 lg:p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          salvar();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <p className="text-sm leading-5 font-medium text-foreground">Nome da fazenda</p>
          <p className="text-base leading-[22px] font-semibold text-foreground">
            {conteudo.fazenda}{' '}
            <span className="text-[13px] font-normal text-muted-foreground">· muda em Cadastro › Estrutura</span>
          </p>
        </div>
        <CamposDeQuantidade
          peso={peso}
          capacidade={capacidade}
          erroPeso={erroPeso}
          erroCapacidade={erroCapacidade}
          aoMudarPeso={setPeso}
          aoMudarCapacidade={setCapacidade}
        />
        <ListaDeRacas racas={racas} aoMudar={setRacas} />
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-3">
          {aviso}
          <Botao type="submit">Salvar configurações</Botao>
        </div>
      </form>
      <OndeAparecem />
    </div>
  );
}

export function TelaConfiguracoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.configuracoes);
  return (
    <PaginaDaAba
      sobretitulo="T-284"
      titulo="Configurações da fazenda"
      descricao="Valem para todos os aparelhos desta fazenda. Quem edita: administrador da fazenda e consultor marcado."
      leitura={leitura}
    >
      {(conteudo) => <Formulario key={leitura.fazendaId} conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
