import type { LoteDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { Dialogo } from '../../cliente/index.ts';
import { DialogoDeAcao, type CampoDaAcao } from './DialogoDeAcao.tsx';
import { DialogoEncerrarLote } from './DialogoEncerrarLote.tsx';

export type AcaoDoLote = 'editar' | 'morte' | 'transferir' | 'pesagem' | 'encerrar' | 'mais';

type EspecificacaoDaAcao = {
  readonly titulo: string;
  readonly descricao: string;
  readonly confirmar: string;
  readonly campos: (lote: LoteDaTelaDeRebanho) => readonly CampoDaAcao[];
};

const ESPECIFICACOES: Record<Exclude<AcaoDoLote, 'encerrar' | 'mais'>, EspecificacaoDaAcao> = {
  editar: {
    titulo: 'Editar lote',
    descricao: 'Altere o nome ou o pasto do lote.',
    confirmar: 'Salvar alterações',
    campos: (lote) => [
      { rotulo: 'Nome do lote', valor: lote.nome },
      { rotulo: 'Pasto', valor: lote.pasto },
    ],
  },
  morte: {
    titulo: 'Registrar morte',
    descricao: 'Informe quantos animais morreram e a causa.',
    confirmar: 'Registrar morte',
    campos: () => [
      { rotulo: 'Animais', valor: '1' },
      { rotulo: 'Causa', valor: '' },
    ],
  },
  transferir: {
    titulo: 'Transferir lote',
    descricao: 'Escolha o pasto de destino. Pasto vedado não recebe lote.',
    confirmar: 'Transferir',
    campos: () => [{ rotulo: 'Pasto de destino', valor: '' }],
  },
  pesagem: {
    titulo: 'Lançar pesagem',
    descricao: 'Informe o peso médio e a data da pesagem.',
    confirmar: 'Lançar pesagem',
    campos: (lote) => [
      { rotulo: 'Peso médio (kg)', valor: lote.pesoKg === null ? '' : String(lote.pesoKg) },
      { rotulo: 'Data da pesagem', valor: '' },
    ],
  },
};

const OPCOES_DO_MENU: readonly { readonly acao: Exclude<AcaoDoLote, 'editar' | 'mais'>; readonly rotulo: string }[] = [
  { acao: 'morte', rotulo: 'Registrar morte' },
  { acao: 'transferir', rotulo: 'Transferir' },
  { acao: 'pesagem', rotulo: 'Lançar pesagem' },
  { acao: 'encerrar', rotulo: 'Encerrar lote' },
];

function MenuDoLote(props: {
  readonly lote: LoteDaTelaDeRebanho;
  readonly aoFechar: () => void;
  readonly aoEscolher: (acao: AcaoDoLote) => void;
}) {
  return (
    <Dialogo forma="modal" titulo={`Ações do lote ${props.lote.id}`} aoFechar={props.aoFechar}>
      <ul className="flex flex-col gap-2">
        {OPCOES_DO_MENU.map((opcao) => (
          <li key={opcao.acao}>
            <Botao
              variante="secundario"
              className="w-full justify-start"
              onClick={() => {
                props.aoEscolher(opcao.acao);
              }}
            >
              {opcao.rotulo}
            </Botao>
          </li>
        ))}
      </ul>
    </Dialogo>
  );
}

export function useAcoesDoLote(simular: () => void): {
  readonly abrir: (acao: AcaoDoLote, lote: LoteDaTelaDeRebanho) => void;
  readonly dialogos: ReactNode;
} {
  const [aberta, setAberta] = useState<{ readonly acao: AcaoDoLote; readonly lote: LoteDaTelaDeRebanho }>();
  const fechar = () => {
    setAberta(undefined);
  };
  const abrir = (acao: AcaoDoLote, lote: LoteDaTelaDeRebanho) => {
    setAberta({ acao, lote });
  };
  if (aberta === undefined) return { abrir, dialogos: null };
  const { acao, lote } = aberta;
  if (acao === 'mais') {
    return {
      abrir,
      dialogos: (
        <MenuDoLote
          lote={lote}
          aoFechar={fechar}
          aoEscolher={(escolha) => {
            abrir(escolha, lote);
          }}
        />
      ),
    };
  }
  if (acao === 'encerrar') {
    return { abrir, dialogos: <DialogoEncerrarLote lote={lote} aoFechar={fechar} aoConfirmar={simular} /> };
  }
  const especificacao = ESPECIFICACOES[acao];
  return {
    abrir,
    dialogos: (
      <DialogoDeAcao
        titulo={`${especificacao.titulo} · ${lote.id}`}
        descricao={especificacao.descricao}
        campos={especificacao.campos(lote)}
        rotuloDeConfirmar={especificacao.confirmar}
        aoFechar={fechar}
        aoConfirmar={simular}
      />
    ),
  };
}
