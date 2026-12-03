import { Botao, CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';

export type NovaOperacao = {
  readonly nome: string;
  readonly produto: string;
  readonly mes: string;
  readonly areaHa: number;
};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

type Rascunho = { readonly nome: string; readonly produto: string; readonly mes: string; readonly area: string };

function validar(rascunho: Rascunho): NovaOperacao | string {
  const areaHa = Number(rascunho.area.replace(',', '.'));
  if (rascunho.nome.trim() === '') return 'Dê um nome à operação (ex.: Calagem dez/26).';
  if (!Number.isFinite(areaHa) || areaHa <= 0) return 'Informe a área planejada em hectares (maior que zero).';
  return { nome: rascunho.nome.trim(), produto: rascunho.produto.trim(), mes: rascunho.mes, areaHa };
}

function Campos(props: { readonly valor: Rascunho; readonly aoMudar: (novo: Partial<Rascunho>) => void }) {
  return (
    <>
      <CampoDeTexto
        rotulo="Operação"
        value={props.valor.nome}
        onChange={(evento) => {
          props.aoMudar({ nome: evento.target.value });
        }}
      />
      <CampoDeTexto
        rotulo="Produto · dose/ha"
        value={props.valor.produto}
        onChange={(evento) => {
          props.aoMudar({ produto: evento.target.value });
        }}
      />
      <Seletor
        rotulo="Mês"
        valor={props.valor.mes}
        aoMudar={(mes) => {
          props.aoMudar({ mes });
        }}
        opcoes={MESES.map((mes) => ({ valor: mes, rotulo: mes }))}
      />
      <NumeroComUnidade
        rotulo="Área planejada"
        unidade="ha"
        inputMode="decimal"
        value={props.valor.area}
        onChange={(evento) => {
          props.aoMudar({ area: evento.target.value });
        }}
      />
    </>
  );
}

export function DialogoDeOperacao(props: {
  readonly aoFechar: () => void;
  readonly aoConfirmar: (operacao: NovaOperacao) => void;
}) {
  const [rascunho, setRascunho] = useState<Rascunho>({ nome: '', produto: '', mes: 'dez', area: '' });
  const [erro, setErro] = useState<string | undefined>();
  const confirmar = () => {
    const resultado = validar(rascunho);
    if (typeof resultado === 'string') setErro(resultado);
    else props.aoConfirmar(resultado);
  };
  return (
    <Dialogo
      forma="modal"
      titulo="Nova operação"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao onClick={confirmar}>Adicionar ao rascunho</Botao>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">Entra no rascunho do plano de tratos e vale depois de publicar.</p>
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
