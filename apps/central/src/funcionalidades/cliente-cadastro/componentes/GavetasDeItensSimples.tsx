import type {
  PluviometroDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
  SistemaDeTerminacaoDaTelaDeCadastro,
} from '@central/aplicacao';
import { Botao, CampoDeTexto } from '@central/ui';
import { useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';
import { ListaDeItens, RodapeDaGaveta } from './ItensDaGaveta.tsx';

export function GavetaDosPluviometros(props: {
  readonly retiro: RetiroDaTelaDeCadastro;
  readonly pluviometros: readonly PluviometroDaTelaDeCadastro[];
  readonly aoFechar: () => void;
  readonly aoSalvar: (pluviometro: PluviometroDaTelaDeCadastro | null, nome: string) => void;
  readonly aoInativar: (pluviometro: PluviometroDaTelaDeCadastro) => void;
}) {
  const [editando, setEditando] = useState<PluviometroDaTelaDeCadastro | null>(null);
  const [nome, setNome] = useState('');
  return (
    <Dialogo
      forma="gaveta"
      titulo={`Pluviômetros de ${props.retiro.nome}`}
      aoFechar={props.aoFechar}
      rodape={<RodapeDaGaveta aoFechar={props.aoFechar} />}
    >
      <div className="flex flex-col gap-3 border border-border bg-secondary p-3">
        <CampoDeTexto
          rotulo="Nome do pluviômetro"
          value={nome}
          onChange={(evento) => {
            setNome(evento.target.value);
          }}
        />
        <Botao
          disabled={nome.trim() === ''}
          onClick={() => {
            props.aoSalvar(editando, nome.trim());
            setNome('');
            setEditando(null);
          }}
        >
          {editando === null ? 'Adicionar pluviômetro' : 'Salvar pluviômetro'}
        </Botao>
      </div>
      <ListaDeItens
        rotulo="Pluviômetros"
        vazio="Nenhum pluviômetro neste retiro."
        itens={props.pluviometros.map((pluviometro) => ({
          id: pluviometro.id,
          titulo: pluviometro.nome,
          detalhe: null,
        }))}
        aoEditar={(id) => {
          const pluviometro = props.pluviometros.find((item) => item.id === id) ?? null;
          setEditando(pluviometro);
          setNome(pluviometro?.nome ?? '');
        }}
        aoInativar={(id) => {
          const pluviometro = props.pluviometros.find((item) => item.id === id);
          if (pluviometro !== undefined) props.aoInativar(pluviometro);
        }}
      />
    </Dialogo>
  );
}

export function GavetaDosSistemas(props: {
  readonly sistemas: readonly SistemaDeTerminacaoDaTelaDeCadastro[];
  readonly aoFechar: () => void;
  readonly aoSalvar: (sistema: SistemaDeTerminacaoDaTelaDeCadastro | null, nome: string) => void;
  readonly aoInativar: (sistema: SistemaDeTerminacaoDaTelaDeCadastro) => void;
}) {
  const [editando, setEditando] = useState<SistemaDeTerminacaoDaTelaDeCadastro | null>(null);
  const [nome, setNome] = useState('');
  return (
    <Dialogo
      forma="gaveta"
      titulo="Sistemas de terminação"
      aoFechar={props.aoFechar}
      rodape={<RodapeDaGaveta aoFechar={props.aoFechar} />}
    >
      <div className="flex flex-col gap-3 border border-border bg-secondary p-3">
        <CampoDeTexto
          rotulo="Nome do sistema"
          value={nome}
          onChange={(evento) => {
            setNome(evento.target.value);
          }}
        />
        <Botao
          disabled={nome.trim() === ''}
          onClick={() => {
            props.aoSalvar(editando, nome.trim());
            setNome('');
            setEditando(null);
          }}
        >
          {editando === null ? 'Adicionar sistema' : 'Salvar sistema'}
        </Botao>
      </div>
      <ListaDeItens
        rotulo="Sistemas de terminação"
        vazio="Nenhum sistema de terminação cadastrado."
        itens={props.sistemas.map((sistema) => ({ id: sistema.id, titulo: sistema.nome, detalhe: null }))}
        aoEditar={(id) => {
          const sistema = props.sistemas.find((item) => item.id === id) ?? null;
          setEditando(sistema);
          setNome(sistema?.nome ?? '');
        }}
        aoInativar={(id) => {
          const sistema = props.sistemas.find((item) => item.id === id);
          if (sistema !== undefined) props.aoInativar(sistema);
        }}
      />
    </Dialogo>
  );
}
