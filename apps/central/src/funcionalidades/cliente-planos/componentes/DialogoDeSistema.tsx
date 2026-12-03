import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';

export type DadosDoSistema = {
  readonly nome: string;
  readonly diasPadrao: number | null;
  readonly capacidade: number | null;
};

type Rascunho = { readonly nome: string; readonly dias: string; readonly capacidade: string };

function numeroOuNulo(texto: string) {
  const valor = Number(texto.replace(',', '.'));
  return texto.trim() === '' || !Number.isFinite(valor) ? null : valor;
}

function Campos(props: { readonly valor: Rascunho; readonly aoMudar: (novo: Partial<Rascunho>) => void }) {
  return (
    <>
      <CampoDeTexto
        rotulo="Nome"
        value={props.valor.nome}
        onChange={(evento) => {
          props.aoMudar({ nome: evento.target.value });
        }}
      />
      <NumeroComUnidade
        rotulo="Dias padrão"
        unidade="dias"
        inputMode="numeric"
        value={props.valor.dias}
        onChange={(evento) => {
          props.aoMudar({ dias: evento.target.value });
        }}
      />
      <NumeroComUnidade
        rotulo="Capacidade"
        unidade="cab"
        inputMode="numeric"
        value={props.valor.capacidade}
        onChange={(evento) => {
          props.aoMudar({ capacidade: evento.target.value });
        }}
      />
    </>
  );
}

export function DialogoDeSistema(props: {
  readonly aoFechar: () => void;
  readonly aoConfirmar: (sistema: DadosDoSistema) => void;
}) {
  const [rascunho, setRascunho] = useState<Rascunho>({ nome: '', dias: '', capacidade: '' });
  const [erro, setErro] = useState<string | undefined>();
  const salvar = () => {
    if (rascunho.nome.trim() === '') {
      setErro('Dê um nome ao sistema.');
      return;
    }
    props.aoConfirmar({
      nome: rascunho.nome.trim(),
      diasPadrao: numeroOuNulo(rascunho.dias),
      capacidade: numeroOuNulo(rascunho.capacidade),
    });
  };
  return (
    <Dialogo
      forma="modal"
      titulo="Novo sistema de terminação"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao onClick={salvar}>Salvar sistema</Botao>
        </>
      }
    >
      <Campos
        valor={rascunho}
        aoMudar={(novo) => {
          setRascunho((atual) => ({ ...atual, ...novo }));
        }}
      />
      {erro === undefined ? null : (
        <p role="alert" className="text-[13px] text-destructive">
          {erro}
        </p>
      )}
    </Dialogo>
  );
}
