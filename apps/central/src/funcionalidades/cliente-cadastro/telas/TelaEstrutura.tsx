import type { RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDaEstrutura } from '../componentes/CorpoDaEstrutura.tsx';
import { DialogoDeExclusaoDeRetiro, DialogoDePasto, DialogoDeRetiro } from '../componentes/DialogosDaEstrutura.tsx';

export const prancheta = 'T-280' as const;

type Dialogo =
  | { readonly tipo: 'retiro' | 'pasto' | 'nenhum' }
  | { readonly tipo: 'excluir'; readonly retiro: RetiroDaTelaDeCadastro };

export function TelaEstrutura() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.estrutura);
  const [dialogo, setDialogo] = useState<Dialogo>({ tipo: 'nenhum' });
  const { aviso, simular } = useSimulacaoDeGravacao();
  const fechar = () => {
    setDialogo({ tipo: 'nenhum' });
  };
  const confirmar = () => {
    fechar();
    simular();
  };
  return (
    <PaginaDaAba
      sobretitulo="T-280"
      titulo="Estrutura da fazenda"
      descricao="Retiros, pastos, currais, cochos, pluviômetros e sistemas de terminação."
      leitura={leitura}
      acoes={
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              setDialogo({ tipo: 'retiro' });
            }}
          >
            + Novo retiro
          </Botao>
          <Botao
            onClick={() => {
              setDialogo({ tipo: 'pasto' });
            }}
          >
            + Novo pasto
          </Botao>
        </>
      }
    >
      {(conteudo) => (
        <>
          <CorpoDaEstrutura
            fazendaId={leitura.fazendaId}
            conteudo={conteudo}
            aoExcluir={(retiro) => {
              setDialogo({ tipo: 'excluir', retiro });
            }}
          />
          {dialogo.tipo === 'retiro' ? <DialogoDeRetiro aoFechar={fechar} aoConfirmar={confirmar} /> : null}
          {dialogo.tipo === 'pasto' ? (
            <DialogoDePasto retiros={conteudo.retiros} aoFechar={fechar} aoConfirmar={confirmar} />
          ) : null}
          {dialogo.tipo === 'excluir' ? (
            <DialogoDeExclusaoDeRetiro retiro={dialogo.retiro} aoFechar={fechar} aoConfirmar={confirmar} />
          ) : null}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
