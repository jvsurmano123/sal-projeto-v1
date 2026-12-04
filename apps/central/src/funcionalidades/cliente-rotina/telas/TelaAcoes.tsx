import type { AcaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDoEnvio, useEnvio } from '../../comum';
import { FormularioDaAcao } from '../../rotina/index.ts';
import { ListaDeAcoes } from '../componentes/ListaDeAcoes.tsx';

export const prancheta = 'T-261' as const;

export function TelaAcoes() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.acoes);
  const [feitas, setFeitas] = useState<readonly string[]>([]);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const [concluindo, setConcluindo] = useState<AcaoDaTelaDeRotina>();
  const { situacao, enviar } = useEnvio(() => {
    if (concluindo !== undefined) setFeitas([...feitas, concluindo.id]);
    setConcluindo(undefined);
    leitura.tentarDeNovo();
  });
  const fechar = () => {
    setAbrindo('nao');
  };
  return (
    <PaginaDaAba
      sobretitulo="T-261"
      titulo="Ações do cliente"
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setAbrindo('sim');
          }}
        >
          + Nova ação
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          <ListaDeAcoes
            acoes={conteudo.acoes.filter((acao) => !feitas.includes(acao.id))}
            aoConcluir={(acao) => {
              setConcluindo(acao);
              enviar(gestao.enviarAcao, { id: acao.id, comando: { tipo: 'marcar_feita' } });
            }}
          />
          <p className="text-sm leading-5 text-muted-foreground">
            {conteudo.concluidasNoAno + feitas.length} concluídas este ano
          </p>
          <AvisoDoEnvio situacao={situacao} />
          {abrindo === 'sim' ? (
            <FormularioDaAcao
              origem={{ origem: 'avulsa', origemId: null, titulo: '', fazendaId: leitura.fazendaId }}
              aoFechar={fechar}
              aoGravar={() => {
                fechar();
                leitura.tentarDeNovo();
              }}
            />
          ) : null}
        </>
      )}
    </PaginaDaAba>
  );
}
