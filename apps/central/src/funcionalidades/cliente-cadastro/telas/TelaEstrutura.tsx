import type {
  DadosDaEstruturaDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
} from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, type LeituraDaTela } from '../../cliente/index.ts';
import { AvisoDoEnvio } from '../../comum';
import { inativarPasto } from '../componentes/acoesDaEstrutura.ts';
import type { AcoesDaTelaDaEstrutura } from '../componentes/CorpoDaEstrutura.tsx';
import { CorpoDaEstrutura } from '../componentes/CorpoDaEstrutura.tsx';
import { DialogoDaEstrutura, type Dialogo } from '../componentes/DialogosDaEstruturaDaTela.tsx';
import { useGravacaoDaEstrutura } from '../componentes/useGravacaoDaEstrutura.ts';

export const prancheta = 'T-280' as const;

function useTelaDaEstrutura(leitura: LeituraDaTela<DadosDaEstruturaDaTelaDeCadastro>) {
  const { gestao } = useCasosDeUso();
  const [dialogo, setDialogo] = useState<Dialogo>({ tipo: 'nenhum' });
  const [retiroId, setRetiroId] = useState<string>();
  const { situacao, enviar } = useGravacaoDaEstrutura(leitura.tentarDeNovo);
  const contexto = { gestao, fazendaId: leitura.fazendaId, enviar };
  const fechar = () => {
    setDialogo({ tipo: 'nenhum' });
  };
  const acoes: AcoesDaTelaDaEstrutura = {
    aoNovoRetiro: () => {
      setDialogo({ tipo: 'retiro', retiro: null });
    },
    aoEditarRetiro: (retiro: RetiroDaTelaDeCadastro) => {
      setDialogo({ tipo: 'retiro', retiro });
    },
    aoExcluirRetiro: (retiro: RetiroDaTelaDeCadastro) => {
      setDialogo({ tipo: 'excluir', retiro });
    },
    aoAbrirCurrais: (retiro: RetiroDaTelaDeCadastro) => {
      setDialogo({ tipo: 'currais', retiro });
    },
    aoAbrirCochos: (retiro: RetiroDaTelaDeCadastro) => {
      setDialogo({ tipo: 'cochos', retiro });
    },
    aoAbrirPluviometros: (retiro: RetiroDaTelaDeCadastro) => {
      setDialogo({ tipo: 'pluviometros', retiro });
    },
    aoAbrirSistemas: () => {
      setDialogo({ tipo: 'sistemas' });
    },
    aoNovoPasto: () => {
      setDialogo({ tipo: 'pasto', pasto: null });
    },
    aoEditarPasto: (pasto: PastoDaTelaDeCadastro) => {
      setDialogo({ tipo: 'pasto', pasto });
    },
    aoInativarPasto: (pasto: PastoDaTelaDeCadastro) => {
      inativarPasto(contexto, pasto);
    },
  };
  return { dialogo, retiroId, escolher: setRetiroId, situacao, fechar, contexto, acoes };
}

export function TelaEstrutura() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.estrutura);
  const tela = useTelaDaEstrutura(leitura);
  return (
    <PaginaDaAba sobretitulo="T-280" titulo="Estrutura da fazenda" leitura={leitura}>
      {(conteudo) => (
        <>
          <CorpoDaEstrutura
            fazendaId={leitura.fazendaId}
            conteudo={conteudo}
            retiroId={tela.retiroId}
            aoEscolher={tela.escolher}
            acoes={tela.acoes}
          />
          <AvisoDoEnvio situacao={tela.situacao} />
          <DialogoDaEstrutura
            dialogo={tela.dialogo}
            conteudo={conteudo}
            contexto={tela.contexto}
            retiroId={tela.retiroId}
            fechar={tela.fechar}
          />
        </>
      )}
    </PaginaDaAba>
  );
}
