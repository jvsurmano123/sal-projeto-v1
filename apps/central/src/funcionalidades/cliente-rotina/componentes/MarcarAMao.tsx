import type { LancamentoParaMarcarDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useId, useState } from 'react';
import { DialogoDeSacos } from './DialogoDeSacos.tsx';

function SeletorDaDistribuicao(props: {
  readonly lancamentos: readonly LancamentoParaMarcarDaTelaDeRotina[];
  readonly escolhido: string;
  readonly aoEscolher: (id: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm leading-5 font-medium text-foreground">
        Distribuição
      </label>
      <select
        id={id}
        value={props.escolhido}
        onChange={(evento) => {
          props.aoEscolher(evento.target.value);
        }}
        className="h-10 w-full min-w-0 rounded-none border border-input bg-card px-3 text-sm text-foreground"
      >
        {props.lancamentos.map((item) => (
          <option key={item.id} value={item.id}>
            {item.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

export function MarcarAMao(props: {
  readonly lancamentos: readonly LancamentoParaMarcarDaTelaDeRotina[];
  readonly aoMarcar: (eventoId: string, sacos: number, motivo: string) => void;
}) {
  const [escolhido, setEscolhido] = useState(props.lancamentos[0]?.id ?? '');
  const [aberto, setAberto] = useState(false);
  const lancamento = props.lancamentos.find((item) => item.id === escolhido);
  if (props.lancamentos.length === 0) return null;
  return (
    <section aria-label="Marcar à mão" className="flex flex-col gap-3 border border-border bg-card p-4 lg:p-5">
      <h3 className="text-base leading-6 font-semibold text-foreground">Marcar um lançamento à mão</h3>
      <p className="text-sm leading-5 text-muted-foreground">
        Viu um número estranho que a regra não pegou? Escolha a distribuição e sugira o valor certo à fazenda.
      </p>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-end">
        <SeletorDaDistribuicao lancamentos={props.lancamentos} escolhido={escolhido} aoEscolher={setEscolhido} />
        <Botao
          variante="secundario"
          disabled={lancamento === undefined}
          onClick={() => {
            setAberto(true);
          }}
        >
          Marcar e sugerir…
        </Botao>
      </div>
      {!aberto || lancamento === undefined ? null : (
        <DialogoDeSacos
          titulo="Marcar e sugerir a correção"
          rotuloDosSacos="Sacos corretos"
          rotuloDoMotivo="Por que parece errado"
          textoDoBotao="Enviar à fazenda"
          aoFechar={() => {
            setAberto(false);
          }}
          aoConfirmar={(sacos, motivo) => {
            setAberto(false);
            props.aoMarcar(lancamento.id, sacos, motivo);
          }}
        >
          <p className="text-sm leading-5 text-foreground">{lancamento.rotulo}</p>
        </DialogoDeSacos>
      )}
    </section>
  );
}
