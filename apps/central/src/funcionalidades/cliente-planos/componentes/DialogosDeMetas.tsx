import { Botao } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';

type Opcional = { readonly id: string; readonly nome: string };

function Rodape(props: { readonly aoFechar: () => void; readonly aoConfirmar: () => void; readonly rotulo: string }) {
  return (
    <>
      <Botao variante="secundario" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao onClick={props.aoConfirmar}>{props.rotulo}</Botao>
    </>
  );
}

export function DialogoDeMetaOpcional(props: {
  readonly opcoes: readonly Opcional[];
  readonly aoFechar: () => void;
  readonly aoConfirmar: (escolhida: Opcional | undefined) => void;
}) {
  const [escolhido, setEscolhido] = useState(props.opcoes[0]?.id ?? '');
  return (
    <Dialogo
      forma="modal"
      titulo="Meta opcional"
      aoFechar={props.aoFechar}
      rodape={
        <Rodape
          aoFechar={props.aoFechar}
          rotulo="Adicionar meta"
          aoConfirmar={() => {
            props.aoConfirmar(props.opcoes.find((opcao) => opcao.id === escolhido));
          }}
        />
      }
    >
      <Seletor
        rotulo="Indicador opcional"
        valor={escolhido}
        aoMudar={setEscolhido}
        opcoes={props.opcoes.map((opcao) => ({ valor: opcao.id, rotulo: opcao.nome }))}
      />
    </Dialogo>
  );
}

export function DialogoDeEntregaDasMetas(props: { readonly aoFechar: () => void; readonly aoConfirmar: () => void }) {
  return (
    <Dialogo
      forma="modal"
      titulo="Entregar para acordo"
      aoFechar={props.aoFechar}
      rodape={<Rodape aoFechar={props.aoFechar} aoConfirmar={props.aoConfirmar} rotulo="Entregar" />}
    >
      <p className="text-sm">
        O cliente recebe as metas sugeridas e as acordadas até agora para conferir antes da reunião.
      </p>
    </Dialogo>
  );
}
