import type {
  ComandoDaSugestaoDoConsultor,
  DadosDasSugestoesDaTelaDeRotina,
  SugestaoDaTelaDeRotina,
} from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDeJaDecidida, AvisoDoEnvio, useEnvio, useSugestaoJaDecidida } from '../../comum';
import {
  DESCARTAR,
  DialogoDaSugestao,
  SUGERIR_ANULAR,
  SUGERIR_CORRECAO,
  type DialogoDeSugestao,
} from '../componentes/DialogoDaSugestao.tsx';
import { LinhaDaSugestao } from '../componentes/LinhaDaSugestao.tsx';
import { MarcarAMao } from '../componentes/MarcarAMao.tsx';

export const prancheta = 'T-264' as const;

function ListaDeSugestoes(props: {
  readonly conteudo: DadosDasSugestoesDaTelaDeRotina;
  readonly fazendaId: string;
  readonly aoAgir: (sugestao: SugestaoDaTelaDeRotina, acao: string) => void;
}) {
  if (props.conteudo.sugestoes.length === 0) {
    return <p className="text-sm leading-5 text-foreground">Nenhuma marca nem sugestão pendente.</p>;
  }
  return (
    <ul aria-label="Sugestões" className="border border-border bg-card">
      {props.conteudo.sugestoes.map((sugestao) => (
        <LinhaDaSugestao
          key={sugestao.id}
          fazendaId={props.fazendaId}
          sugestao={sugestao}
          aoAgir={(acao) => {
            props.aoAgir(sugestao, acao);
          }}
        />
      ))}
    </ul>
  );
}

export function TelaSugestoes() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.sugestoes);
  const [dialogo, setDialogo] = useState<DialogoDeSugestao>();
  const { situacao, enviar } = useEnvio(() => {
    leitura.tentarDeNovo();
  });
  const { jaDecidida, comJaDecidida } = useSugestaoJaDecidida();
  const agir = (id: string, comando: ComandoDaSugestaoDoConsultor) => {
    if (gestao.agirNaSugestao === undefined) return;
    enviar(comJaDecidida(gestao.agirNaSugestao), { id, comando });
  };
  const fazendaId = leitura.fazendaId;
  return (
    <PaginaDaAba
      titulo="Sugestões de correção"
      descricao="Lançamentos que parecem errados, marcados pelas regras do Padrão Máxima ou por você. Você sugere o valor certo ou descarta; quem aceita ou recusa é o admin ou o gerente da fazenda."
      leitura={leitura}
    >
      {(conteudo) => (
        <>
          <ListaDeSugestoes
            conteudo={conteudo}
            fazendaId={fazendaId}
            aoAgir={(sugestao, acao) => {
              if (acao === SUGERIR_ANULAR) agir(sugestao.id, { tipo: 'sugerir', fazendaId, sacos: null });
              else if (acao === SUGERIR_CORRECAO || acao === DESCARTAR) setDialogo({ sugestao, acao });
            }}
          />
          <MarcarAMao
            lancamentos={conteudo.lancamentosParaMarcar ?? []}
            aoMarcar={(eventoId, sacos, motivo) => {
              agir(eventoId, { tipo: 'marcar', fazendaId, sacos, motivo });
            }}
          />
          {dialogo === undefined ? null : (
            <DialogoDaSugestao
              dialogo={dialogo}
              aoFechar={() => {
                setDialogo(undefined);
              }}
              aoSugerir={(sacos) => {
                setDialogo(undefined);
                agir(dialogo.sugestao.id, { tipo: 'sugerir', fazendaId, sacos });
              }}
              aoDescartar={(motivo) => {
                setDialogo(undefined);
                agir(dialogo.sugestao.id, { tipo: 'descartar', fazendaId, motivo });
              }}
            />
          )}
          {jaDecidida ? <AvisoDeJaDecidida /> : <AvisoDoEnvio situacao={situacao} />}
        </>
      )}
    </PaginaDaAba>
  );
}
