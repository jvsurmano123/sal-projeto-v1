import type {
  CochoDaTelaDeCadastro,
  CurralDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
  SistemaDeTerminacaoDaTelaDeCadastro,
} from '@central/aplicacao';
import { Botao, CampoDeTexto } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { ListaDeItens, RodapeDaGaveta } from './ItensDaGaveta.tsx';

function FormularioDeCurral(props: {
  readonly curral: CurralDaTelaDeCadastro | null;
  readonly sistemas: readonly SistemaDeTerminacaoDaTelaDeCadastro[];
  readonly aoSalvar: (curral: CurralDaTelaDeCadastro | null, nome: string, sistemaId: string | null) => void;
}) {
  const [nome, setNome] = useState(props.curral?.nome ?? '');
  const [sistemaId, setSistemaId] = useState(props.curral?.sistemaDeTerminacaoId ?? '');
  return (
    <div className="flex flex-col gap-3 border border-border bg-secondary p-3">
      <CampoDeTexto
        rotulo="Nome do curral"
        value={nome}
        onChange={(evento) => {
          setNome(evento.target.value);
        }}
      />
      <Seletor
        rotulo="Sistema de terminação"
        valor={sistemaId}
        opcoes={[{ valor: '', rotulo: 'Sem sistema' }, ...props.sistemas.map((s) => ({ valor: s.id, rotulo: s.nome }))]}
        aoMudar={setSistemaId}
      />
      <Botao
        disabled={nome.trim() === ''}
        onClick={() => {
          props.aoSalvar(props.curral, nome.trim(), sistemaId === '' ? null : sistemaId);
          setNome('');
        }}
      >
        {props.curral === null ? 'Adicionar curral' : 'Salvar curral'}
      </Botao>
    </div>
  );
}

export function GavetaDosCurrais(props: {
  readonly retiro: RetiroDaTelaDeCadastro;
  readonly currais: readonly CurralDaTelaDeCadastro[];
  readonly sistemas: readonly SistemaDeTerminacaoDaTelaDeCadastro[];
  readonly aoFechar: () => void;
  readonly aoSalvar: (curral: CurralDaTelaDeCadastro | null, nome: string, sistemaId: string | null) => void;
  readonly aoInativar: (curral: CurralDaTelaDeCadastro) => void;
}) {
  const [editando, setEditando] = useState<CurralDaTelaDeCadastro | null>(null);
  const nomeDoSistema = (id: string | null) =>
    id === null ? null : (props.sistemas.find((sistema) => sistema.id === id)?.nome ?? null);
  return (
    <Dialogo
      forma="gaveta"
      titulo={`Currais de ${props.retiro.nome}`}
      aoFechar={props.aoFechar}
      rodape={<RodapeDaGaveta aoFechar={props.aoFechar} />}
    >
      <FormularioDeCurral
        key={editando?.id ?? 'novo'}
        curral={editando}
        sistemas={props.sistemas}
        aoSalvar={props.aoSalvar}
      />
      <ListaDeItens
        rotulo="Currais"
        vazio="Nenhum curral neste retiro."
        itens={props.currais.map((curral) => ({
          id: curral.id,
          titulo: curral.nome,
          detalhe: nomeDoSistema(curral.sistemaDeTerminacaoId),
        }))}
        aoEditar={(id) => {
          setEditando(props.currais.find((curral) => curral.id === id) ?? null);
        }}
        aoInativar={(id) => {
          const curral = props.currais.find((item) => item.id === id);
          if (curral !== undefined) props.aoInativar(curral);
        }}
      />
    </Dialogo>
  );
}

export type PedidoDoFormularioDeCocho = {
  readonly cocho: CochoDaTelaDeCadastro | null;
  readonly pastoId: string;
  readonly nome: string;
  readonly principal: boolean;
};

function estadoInicialDoCocho(cocho: CochoDaTelaDeCadastro | null, opcoes: ReadonlyArray<{ readonly valor: string }>) {
  if (cocho !== null) return { pastoId: cocho.pastoId, nome: cocho.nome, principal: cocho.principal };
  return { pastoId: opcoes[0]?.valor ?? '', nome: '', principal: false };
}

function FormularioDeCocho(props: {
  readonly pastos: readonly PastoDaTelaDeCadastro[];
  readonly cocho: CochoDaTelaDeCadastro | null;
  readonly aoSalvar: (pedido: PedidoDoFormularioDeCocho) => void;
}) {
  const opcoes = props.pastos.map((pasto) => ({ valor: pasto.id, rotulo: pasto.nome }));
  const iniciais = estadoInicialDoCocho(props.cocho, opcoes);
  const [pastoId, setPastoId] = useState(iniciais.pastoId);
  const [nome, setNome] = useState(iniciais.nome);
  const [principal, setPrincipal] = useState(iniciais.principal);
  return (
    <div className="flex flex-col gap-3 border border-border bg-secondary p-3">
      <Seletor rotulo="Pasto do cocho" valor={pastoId} opcoes={opcoes} aoMudar={setPastoId} />
      <CampoDeTexto
        rotulo="Nome do cocho"
        value={nome}
        onChange={(evento) => {
          setNome(evento.target.value);
        }}
      />
      <label className="flex min-h-11 items-center gap-2 text-sm text-foreground lg:min-h-9">
        <input
          type="checkbox"
          checked={principal}
          onChange={(evento) => {
            setPrincipal(evento.target.checked);
          }}
          className="size-4 accent-primary"
        />
        Cocho principal deste local
      </label>
      <Botao
        disabled={nome.trim() === '' || pastoId === ''}
        onClick={() => {
          props.aoSalvar({ cocho: props.cocho, pastoId, nome: nome.trim(), principal });
          setNome('');
          setPrincipal(false);
        }}
      >
        {props.cocho === null ? 'Adicionar cocho' : 'Salvar cocho'}
      </Botao>
    </div>
  );
}

export function GavetaDosCochos(props: {
  readonly retiro: RetiroDaTelaDeCadastro;
  readonly cochos: readonly CochoDaTelaDeCadastro[];
  readonly pastos: readonly PastoDaTelaDeCadastro[];
  readonly aoFechar: () => void;
  readonly aoSalvar: (pedido: PedidoDoFormularioDeCocho) => void;
  readonly aoInativar: (cocho: CochoDaTelaDeCadastro) => void;
}) {
  const [editando, setEditando] = useState<CochoDaTelaDeCadastro | null>(null);
  const nomeDoLocal = (cocho: CochoDaTelaDeCadastro) =>
    props.pastos.find((pasto) => pasto.id === cocho.pastoId)?.nome ?? 'Pasto';
  return (
    <Dialogo
      forma="gaveta"
      titulo={`Cochos de ${props.retiro.nome}`}
      aoFechar={props.aoFechar}
      rodape={<RodapeDaGaveta aoFechar={props.aoFechar} />}
    >
      <FormularioDeCocho
        key={editando?.id ?? 'novo'}
        pastos={props.pastos}
        cocho={editando}
        aoSalvar={props.aoSalvar}
      />
      <ListaDeItens
        rotulo="Cochos"
        vazio="Nenhum cocho neste retiro."
        itens={props.cochos.map((cocho) => ({
          id: cocho.id,
          titulo: cocho.nome,
          detalhe: `${cocho.principal ? 'Principal · ' : ''}${nomeDoLocal(cocho)}`,
        }))}
        aoEditar={(id) => {
          setEditando(props.cochos.find((cocho) => cocho.id === id) ?? null);
        }}
        aoInativar={(id) => {
          const cocho = props.cochos.find((item) => item.id === id);
          if (cocho !== undefined) props.aoInativar(cocho);
        }}
      />
    </Dialogo>
  );
}
