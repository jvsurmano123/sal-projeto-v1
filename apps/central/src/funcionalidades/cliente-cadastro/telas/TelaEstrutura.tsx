import type {
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
} from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, type LeituraDaTela } from '../../cliente/index.ts';
import { AvisoDoEnvio, useEnvio } from '../../comum';
import { CorpoDaEstrutura } from '../componentes/CorpoDaEstrutura.tsx';
import { DialogoDeExclusaoDeRetiro, DialogoDePasto, DialogoDeRetiro } from '../componentes/DialogosDaEstrutura.tsx';

export const prancheta = 'T-280' as const;

type Dialogo =
  | { readonly tipo: 'retiro' | 'pasto' | 'nenhum' }
  | { readonly tipo: 'excluir'; readonly retiro: RetiroDaTelaDeCadastro };

function useEstrutura(leitura: LeituraDaTela<DadosDaEstruturaDaTelaDeCadastro>) {
  const { gestao } = useCasosDeUso();
  const [dialogo, setDialogo] = useState<Dialogo>({ tipo: 'nenhum' });
  const { situacao, enviar } = useEnvio(() => {
    setDialogo({ tipo: 'nenhum' });
    leitura.tentarDeNovo();
  });
  const fechar = () => {
    setDialogo({ tipo: 'nenhum' });
  };
  const acoes = {
    criarRetiro: (nome: string) => {
      if (gestao.gerirRetiro === undefined) return;
      enviar(gestao.gerirRetiro, {
        id: gestao.novoId(),
        comando: { tipo: 'criar', fazendaId: leitura.fazendaId, nome },
      });
    },
    criarPasto: (pasto: { readonly nome: string; readonly retiroId: string; readonly areaHa: number }) => {
      if (gestao.enviarPasto === undefined) return;
      enviar(gestao.enviarPasto, {
        id: gestao.novoId(),
        comando: { fazendaId: leitura.fazendaId, ...pasto },
      });
    },
    inativarRetiro: (retiro: RetiroDaTelaDeCadastro) => {
      if (gestao.gerirRetiro === undefined) return;
      enviar(gestao.gerirRetiro, {
        id: retiro.id,
        comando: { tipo: 'inativar', fazendaId: leitura.fazendaId },
      });
    },
    inativarPasto: (pasto: PastoDaTelaDeCadastro) => {
      if (gestao.inativarPastos === undefined) return;
      enviar(gestao.inativarPastos, {
        id: pasto.id,
        comando: { fazendaId: leitura.fazendaId, pastoIds: [pasto.id] },
      });
    },
  };
  return { dialogo, setDialogo, fechar, situacao, acoes };
}

function DialogosDaTela(props: {
  readonly dialogo: Dialogo;
  readonly conteudo: DadosDaEstruturaDaTelaDeCadastro;
  readonly fechar: () => void;
  readonly acoes: ReturnType<typeof useEstrutura>['acoes'];
}) {
  if (props.dialogo.tipo === 'retiro') {
    return <DialogoDeRetiro aoFechar={props.fechar} aoConfirmar={props.acoes.criarRetiro} />;
  }
  if (props.dialogo.tipo === 'pasto') {
    return (
      <DialogoDePasto retiros={props.conteudo.retiros} aoFechar={props.fechar} aoConfirmar={props.acoes.criarPasto} />
    );
  }
  if (props.dialogo.tipo === 'excluir') {
    const retiro = props.dialogo.retiro;
    return (
      <DialogoDeExclusaoDeRetiro
        retiro={retiro}
        aoFechar={props.fechar}
        aoConfirmar={() => {
          props.acoes.inativarRetiro(retiro);
        }}
      />
    );
  }
  return null;
}

export function TelaEstrutura() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.estrutura);
  const tela = useEstrutura(leitura);
  return (
    <PaginaDaAba sobretitulo="T-280" titulo="Estrutura da fazenda" leitura={leitura}>
      {(conteudo) => (
        <>
          <CorpoDaEstrutura
            fazendaId={leitura.fazendaId}
            conteudo={conteudo}
            aoAgir={tela.fechar}
            aoInativarPasto={tela.acoes.inativarPasto}
            aoNovoRetiro={() => {
              tela.setDialogo({ tipo: 'retiro' });
            }}
            aoNovoPasto={() => {
              tela.setDialogo({ tipo: 'pasto' });
            }}
            aoExcluir={(retiro) => {
              tela.setDialogo({ tipo: 'excluir', retiro });
            }}
          />
          <AvisoDoEnvio situacao={tela.situacao} />
          <DialogosDaTela dialogo={tela.dialogo} conteudo={conteudo} fechar={tela.fechar} acoes={tela.acoes} />
        </>
      )}
    </PaginaDaAba>
  );
}
