import type { LoteDaFazendaDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';

function idsDosLotesAtuais(
  suplemento: SuplementoDaTelaDeNutricao,
  lotes: readonly LoteDaFazendaDaTelaDeNutricao[],
): ReadonlyArray<string> {
  return lotes.filter((lote) => suplemento.lotes.includes(lote.nome)).map((lote) => lote.id);
}

function SeletorDosLotes(props: {
  readonly lotes: readonly LoteDaFazendaDaTelaDeNutricao[];
  readonly selecionados: ReadonlyArray<string>;
  readonly aoMudar: (lotes: ReadonlyArray<string>) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="lotes-da-formula" className="text-[13px] leading-4 font-medium text-foreground">
        Lotes da fazenda
      </label>
      <select
        id="lotes-da-formula"
        multiple
        value={[...props.selecionados]}
        onChange={(evento) => {
          props.aoMudar([...evento.currentTarget.selectedOptions].map((opcao) => opcao.value));
        }}
        className="h-32 border border-input bg-card px-3 py-2 text-sm text-foreground"
      >
        {props.lotes.map((lote) => (
          <option key={lote.id} value={lote.id}>
            {lote.nome}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DialogoEscolherLotes(props: {
  readonly suplemento: SuplementoDaTelaDeNutricao;
  readonly lotesDaFazenda: readonly LoteDaFazendaDaTelaDeNutricao[];
  readonly gravando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (lotes: ReadonlyArray<string>) => Promise<boolean>;
}) {
  const [selecionados, setSelecionados] = useState<ReadonlyArray<string>>(() =>
    idsDosLotesAtuais(props.suplemento, props.lotesDaFazenda),
  );
  const [aviso, setAviso] = useState<string | null>(null);
  const confirmar = () => {
    if (selecionados.length === 0) {
      setAviso('Escolha pelo menos um lote.');
      return;
    }
    setAviso(null);
    void props.aoConfirmar(selecionados).then((gravou) => {
      if (gravou) props.aoFechar();
    });
  };
  return (
    <Dialogo
      forma="modal"
      titulo={`Lotes que usam ${props.suplemento.nome}`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao carregando={props.gravando === 'sim'} textoCarregando="Gravando" onClick={confirmar}>
            Salvar lotes
          </Botao>
        </>
      }
    >
      <SeletorDosLotes lotes={props.lotesDaFazenda} selecionados={selecionados} aoMudar={setSelecionados} />
      {aviso === null ? null : (
        <p role="alert" className="text-sm leading-5 font-medium text-destructive">
          {aviso}
        </p>
      )}
      {props.erro === null ? null : (
        <p role="alert" className="text-sm leading-5 font-medium text-destructive">
          {props.erro}
        </p>
      )}
    </Dialogo>
  );
}
