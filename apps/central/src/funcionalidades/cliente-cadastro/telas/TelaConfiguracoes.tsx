import type { DadosDasConfiguracoesDaTelaDeCadastro } from '@central/aplicacao';
import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { ListaDeRacas } from '../componentes/ListaDeRacas.tsx';
import { erroDaCapacidade, erroDoPeso } from '../componentes/validacaoDasConfiguracoes.ts';

export const prancheta = 'T-284' as const;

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
    <form
      aria-label="Configurações da fazenda"
      className="flex max-w-2xl flex-col gap-5"
      onSubmit={(evento) => {
        evento.preventDefault();
        salvar();
      }}
    >
      <Cartao titulo="Fazenda">
        <CampoDeTexto rotulo="Nome da fazenda" value={conteudo.fazenda} readOnly />
        <NumeroComUnidade
          rotulo="Peso padrão do saco"
          unidade="kg"
          inputMode="decimal"
          value={peso}
          erro={erroPeso}
          onChange={(evento) => {
            setPeso(evento.target.value);
          }}
        />
        <NumeroComUnidade
          rotulo="Capacidade do veículo"
          unidade="sacos"
          inputMode="numeric"
          value={capacidade}
          erro={erroCapacidade}
          onChange={(evento) => {
            setCapacidade(evento.target.value);
          }}
        />
        {Number(capacidade) === 0 && erroCapacidade === undefined ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            Capacidade 0 significa que ainda não foi informada.
          </p>
        ) : null}
      </Cartao>
      <ListaDeRacas racas={racas} aoMudar={setRacas} />
      <div className="flex flex-wrap items-center gap-3">
        <Botao type="submit">Salvar configurações</Botao>
        {aviso}
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Nome, e-mail e tema do seu perfil ficam no menu do perfil.
      </p>
    </form>
  );
}

export function TelaConfiguracoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.configuracoes);
  return (
    <PaginaDaAba
      sobretitulo="T-284"
      titulo="Configurações da fazenda"
      descricao="Valores que o campo e o Padrão Máxima usam nas contas de sacos e quilos."
      leitura={leitura}
    >
      {(conteudo) => <Formulario key={leitura.fazendaId} conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
