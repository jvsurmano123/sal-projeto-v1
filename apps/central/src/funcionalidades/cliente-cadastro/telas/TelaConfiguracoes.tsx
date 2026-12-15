import type { DadosDasConfiguracoesDaTelaDeCadastro, GravadorDasConfiguracoesDaFazenda } from '@central/aplicacao';
import { Botao, cn, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { EquivalenteEmSacos, useIndisponivel } from '../../comum';
import { ListaDeRacas } from '../componentes/ListaDeRacas.tsx';
import { OndeAparecem } from '../componentes/OndeAparecem.tsx';
import { type AvisoDasConfiguracoes, useGravacaoDasConfiguracoes } from '../componentes/useGravacaoDasConfiguracoes.ts';
import {
  capacidadeDe,
  erroDaCapacidade,
  erroDoPeso,
  numeroDe,
} from '../componentes/validacaoDasConfiguracoes.ts';

const AVISO_INDISPONIVEL = 'Salvar as configurações ainda não grava no banco. Nada é simulado.';

export const prancheta = 'T-284' as const;

function textoDaCapacidade(capacidadeDoVeiculoKg: number | null) {
  return capacidadeDoVeiculoKg === null ? '' : String(capacidadeDoVeiculoKg).replace('.', ',');
}

function pesoDe(texto: string) {
  return erroDoPeso(texto) === undefined ? numeroDe(texto) : null;
}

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
          unidade="kg"
          inputMode="decimal"
          value={props.capacidade}
          erro={props.erroCapacidade}
          onChange={(evento) => {
            props.aoMudarCapacidade(evento.target.value);
          }}
        />
        <EquivalenteEmSacos capacidadeDoVeiculoKg={capacidadeDe(props.capacidade)} pesoDoSacoKg={pesoDe(props.peso)} />
      </div>
    </div>
  );
}

function NomeDaFazenda({ fazenda }: { readonly fazenda: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm leading-5 font-medium text-foreground">Nome da fazenda</p>
      <p className="text-base leading-[22px] font-semibold text-foreground">
        {fazenda} <span className="text-[13px] font-normal text-muted-foreground">· muda em Cadastro › Estrutura</span>
      </p>
    </div>
  );
}

function AvisoDoSalvamento({ aviso }: { readonly aviso: AvisoDasConfiguracoes | undefined }) {
  if (aviso === undefined) return null;
  return (
    <p
      role="status"
      className={cn(
        'border-l-4 px-3 py-2 text-sm text-foreground',
        aviso.tom === 'ok' ? 'border-status-ok bg-status-ok-soft' : 'border-status-danger bg-status-danger-soft',
      )}
    >
      {aviso.texto}
    </p>
  );
}

function Formulario(props: {
  readonly conteudo: DadosDasConfiguracoesDaTelaDeCadastro;
  readonly fazendaId: string;
  readonly gravador: GravadorDasConfiguracoesDaFazenda | undefined;
  readonly recarregar: () => void;
  readonly aoAvisar: (aviso: AvisoDasConfiguracoes) => void;
}) {
  const { conteudo, fazendaId, gravador, recarregar, aoAvisar } = props;
  const [peso, setPeso] = useState(String(conteudo.pesoDoSacoKg).replace('.', ','));
  const [capacidade, setCapacidade] = useState(textoDaCapacidade(conteudo.capacidadeDoVeiculoKg));
  const [racas, setRacas] = useState(conteudo.racas);
  const [mostrarErros, setMostrarErros] = useState<'sim' | 'nao'>('nao');
  const { aviso: avisoSimulado, tentar: simular } = useIndisponivel(AVISO_INDISPONIVEL);
  const { salvando, salvar } = useGravacaoDasConfiguracoes({
    gravador,
    fazendaId,
    recarregar,
    aoSimular: simular,
    aoAvisar,
  });
  const erroPeso = mostrarErros === 'sim' ? erroDoPeso(peso) : undefined;
  const erroCapacidade = mostrarErros === 'sim' ? erroDaCapacidade(capacidade) : undefined;
  const salvarConfiguracoes = () => {
    setMostrarErros('sim');
    if (erroDoPeso(peso) === undefined && erroDaCapacidade(capacidade) === undefined) {
      salvar({ pesoDoSacoKg: numeroDe(peso), capacidadeDoVeiculoKg: capacidadeDe(capacidade) });
    }
  };
  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      <form
        aria-label="Configurações da fazenda"
        className="flex w-full flex-col gap-4 border border-border bg-card p-4 lg:w-[560px] lg:shrink-0 lg:p-5"
        onSubmit={(evento) => {
          evento.preventDefault();
          salvarConfiguracoes();
        }}
      >
        <NomeDaFazenda fazenda={conteudo.fazenda} />
        <CamposDeQuantidade
          peso={peso}
          capacidade={capacidade}
          erroPeso={erroPeso}
          erroCapacidade={erroCapacidade}
          aoMudarPeso={setPeso}
          aoMudarCapacidade={setCapacidade}
        />
        <ListaDeRacas racas={racas} aoMudar={setRacas} leitura={gravador === undefined ? 'editar' : 'somente'} />
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-3">
          {avisoSimulado}
          <Botao type="submit" carregando={salvando === 'sim'} textoCarregando="Salvando…">
            Salvar configurações
          </Botao>
        </div>
      </form>
      <OndeAparecem />
    </div>
  );
}

export function TelaConfiguracoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.configuracoes);
  const [aviso, setAviso] = useState<AvisoDasConfiguracoes>();
  const gravador = paginaDoCliente.cadastro.gravacaoDasConfiguracoes;
  const real = leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real';
  return (
    <PaginaDaAba
      sobretitulo="T-284"
      titulo="Configurações da fazenda"
      descricao="Valem para todos os aparelhos desta fazenda. Quem edita: administrador da fazenda e consultor marcado."
      leitura={leitura}
    >
      {(conteudo) => (
        <>
          <AvisoDoSalvamento aviso={aviso} />
          <Formulario
            key={leitura.fazendaId}
            conteudo={conteudo}
            fazendaId={leitura.fazendaId}
            gravador={real ? gravador : undefined}
            recarregar={leitura.tentarDeNovo}
            aoAvisar={setAviso}
          />
        </>
      )}
    </PaginaDaAba>
  );
}
