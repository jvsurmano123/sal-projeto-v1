import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { Entrada } from '../../comum';
import type { CochoDaImplantacao, ImplantacaoDaFazenda, PastoDaImplantacao } from '../tipos.ts';

export type CochoDigitado = { readonly pastoId: string; readonly nome: string; readonly principal: boolean };

function CochosDoPasto(props: {
  readonly pasto: PastoDaImplantacao;
  readonly cochos: ReadonlyArray<CochoDaImplantacao>;
  readonly aoCadastrar: (cocho: CochoDigitado) => void;
}) {
  const [nome, setNome] = useState('');
  const [principal, setPrincipal] = useState(props.cochos.length === 0);
  return (
    <li className="flex flex-col gap-2 border-t border-border py-3">
      <p className="text-sm font-semibold text-foreground">{props.pasto.nome}</p>
      {props.cochos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum cocho cadastrado.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {props.cochos.map((cocho) => (
            <li key={cocho.id} className="flex items-center gap-2">
              {cocho.nome}
              {cocho.principal ? <SeloDeStatus estado="ok" palavra="Principal" /> : null}
            </li>
          ))}
        </ul>
      )}
      <div className="grid max-w-[560px] grid-cols-1 items-end gap-2 md:grid-cols-[1fr_auto_auto]">
        <Entrada rotulo={`Nome do cocho em ${props.pasto.nome}`} valor={nome} aoMudar={setNome} />
        <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={principal}
            onChange={(evento) => {
              setPrincipal(evento.target.checked);
            }}
          />
          Cocho principal
        </label>
        <Botao
          variante="secundario"
          disabled={nome.trim() === ''}
          onClick={() => {
            props.aoCadastrar({ pastoId: props.pasto.id, nome: nome.trim(), principal });
            setNome('');
            setPrincipal(false);
          }}
        >
          Cadastrar cocho
        </Botao>
      </div>
    </li>
  );
}

export function EtapaDosCochos(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly aoCadastrar: (cocho: CochoDigitado) => void;
}) {
  const { pastos, cochos } = props.implantacao;
  if (pastos.length === 0) {
    return <p className="text-sm text-muted-foreground">Cadastre os pastos antes dos cochos.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] text-muted-foreground">Os cochos podem vir depois; não impedem abrir a fazenda.</p>
      <ul aria-label="Cochos por pasto">
        {pastos.map((pasto) => (
          <CochosDoPasto
            key={pasto.id}
            pasto={pasto}
            cochos={cochos.filter((cocho) => cocho.pasto === pasto.id)}
            aoCadastrar={props.aoCadastrar}
          />
        ))}
      </ul>
    </div>
  );
}
