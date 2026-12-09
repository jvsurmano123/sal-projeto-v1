import type {
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
} from '@central/aplicacao';
import {
  inativarCocho,
  inativarCurral,
  inativarPluviometro,
  inativarRetiro,
  inativarSistema,
  salvarCocho,
  salvarCurral,
  salvarPasto,
  salvarPluviometro,
  salvarRetiro,
  salvarSistema,
  type ContextoDaEstrutura,
} from './acoesDaEstrutura.ts';
import { DialogoDeExclusaoDeRetiro, DialogoDePasto, DialogoDeRetiro } from './DialogosDaEstrutura.tsx';
import { GavetaDosCochos, GavetaDosCurrais } from './GavetasDaEstrutura.tsx';
import { GavetaDosPluviometros, GavetaDosSistemas } from './GavetasDeItensSimples.tsx';

export type Dialogo =
  | { readonly tipo: 'nenhum' }
  | { readonly tipo: 'retiro'; readonly retiro: RetiroDaTelaDeCadastro | null }
  | { readonly tipo: 'pasto'; readonly pasto: PastoDaTelaDeCadastro | null }
  | { readonly tipo: 'excluir'; readonly retiro: RetiroDaTelaDeCadastro }
  | { readonly tipo: 'currais'; readonly retiro: RetiroDaTelaDeCadastro }
  | { readonly tipo: 'cochos'; readonly retiro: RetiroDaTelaDeCadastro }
  | { readonly tipo: 'pluviometros'; readonly retiro: RetiroDaTelaDeCadastro }
  | { readonly tipo: 'sistemas' };

type Props = {
  readonly dialogo: Dialogo;
  readonly conteudo: DadosDaEstruturaDaTelaDeCadastro;
  readonly contexto: ContextoDaEstrutura;
  readonly retiroId: string | undefined;
  readonly fechar: () => void;
};

function CurraisDaTela(props: Props & { readonly retiro: RetiroDaTelaDeCadastro }) {
  const currais = props.conteudo.currais.filter((curral) => curral.retiroId === props.retiro.id);
  return (
    <GavetaDosCurrais
      retiro={props.retiro}
      currais={currais}
      sistemas={props.conteudo.sistemasDeTerminacao}
      aoFechar={props.fechar}
      aoSalvar={(curral, nome, sistemaDeTerminacaoId) => {
        salvarCurral(props.contexto, { retiroId: props.retiro.id, curral, nome, sistemaDeTerminacaoId });
      }}
      aoInativar={(curral) => {
        inativarCurral(props.contexto, curral);
      }}
    />
  );
}

function CochosDaTela(props: Props & { readonly retiro: RetiroDaTelaDeCadastro }) {
  const pastos = props.conteudo.pastos.filter((pasto) => pasto.retiroId === props.retiro.id);
  const idsDosPastos = new Set(pastos.map((pasto) => pasto.id));
  const cochos = props.conteudo.cochos.filter((cocho) => idsDosPastos.has(cocho.pastoId));
  return (
    <GavetaDosCochos
      retiro={props.retiro}
      cochos={cochos}
      pastos={pastos}
      aoFechar={props.fechar}
      aoSalvar={(pedido) => {
        salvarCocho(props.contexto, pedido);
      }}
      aoInativar={(cocho) => {
        inativarCocho(props.contexto, cocho);
      }}
    />
  );
}

function PluviometrosDaTela(props: Props & { readonly retiro: RetiroDaTelaDeCadastro }) {
  const pluviometros = props.conteudo.pluviometros.filter((pluviometro) => pluviometro.retiroId === props.retiro.id);
  return (
    <GavetaDosPluviometros
      retiro={props.retiro}
      pluviometros={pluviometros}
      aoFechar={props.fechar}
      aoSalvar={(pluviometro, nome) => {
        salvarPluviometro(props.contexto, { retiroId: props.retiro.id, pluviometro, nome });
      }}
      aoInativar={(pluviometro) => {
        inativarPluviometro(props.contexto, pluviometro);
      }}
    />
  );
}

function RetiroDaTela(props: Props & { readonly dialogo: Extract<Dialogo, { tipo: 'retiro' }> }) {
  return (
    <DialogoDeRetiro
      retiro={props.dialogo.retiro}
      capatazes={props.conteudo.capatazes}
      aoFechar={props.fechar}
      aoConfirmar={(nome, capatazes) => {
        salvarRetiro(props.contexto, { retiro: props.dialogo.retiro, nome, capatazes });
        props.fechar();
      }}
    />
  );
}

function PastoDaTela(props: Props & { readonly dialogo: Extract<Dialogo, { tipo: 'pasto' }> }) {
  return (
    <DialogoDePasto
      retiros={props.conteudo.retiros}
      pasto={props.dialogo.pasto}
      retiroPadraoId={props.retiroId}
      aoFechar={props.fechar}
      aoConfirmar={(novo) => {
        salvarPasto(props.contexto, { pasto: props.dialogo.pasto, ...novo });
        props.fechar();
      }}
    />
  );
}

export function DialogoDaEstrutura(props: Props) {
  const { dialogo } = props;
  if (dialogo.tipo === 'nenhum') return null;
  if (dialogo.tipo === 'retiro') return <RetiroDaTela {...props} dialogo={dialogo} />;
  if (dialogo.tipo === 'pasto') return <PastoDaTela {...props} dialogo={dialogo} />;
  if (dialogo.tipo === 'excluir') {
    return (
      <DialogoDeExclusaoDeRetiro
        retiro={dialogo.retiro}
        aoFechar={props.fechar}
        aoConfirmar={() => {
          inativarRetiro(props.contexto, dialogo.retiro);
          props.fechar();
        }}
      />
    );
  }
  if (dialogo.tipo === 'currais') return <CurraisDaTela {...props} retiro={dialogo.retiro} />;
  if (dialogo.tipo === 'cochos') return <CochosDaTela {...props} retiro={dialogo.retiro} />;
  if (dialogo.tipo === 'pluviometros') return <PluviometrosDaTela {...props} retiro={dialogo.retiro} />;
  return (
    <GavetaDosSistemas
      sistemas={props.conteudo.sistemasDeTerminacao}
      aoFechar={props.fechar}
      aoSalvar={(sistema, nome) => {
        salvarSistema(props.contexto, sistema, nome);
      }}
      aoInativar={(sistema) => {
        inativarSistema(props.contexto, sistema);
      }}
    />
  );
}
