import type { DadosDasSugestoesDaTelaDeRotina, SugestaoDaTelaDeRotina } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDoEnvio, useEnvio } from '../../comum';
import { CORRIGIR, DialogoDaSugestao, ESTA_CERTO, type DialogoDeSugestao } from '../componentes/DialogoDaSugestao.tsx';
import { LinhaDaSugestao } from '../componentes/LinhaDaSugestao.tsx';

export const prancheta = 'T-264' as const;

function ListaDeSugestoes(props: {
  readonly conteudo: DadosDasSugestoesDaTelaDeRotina;
  readonly fazendaId: string;
  readonly tratadas: readonly string[];
  readonly aoAgir: (sugestao: SugestaoDaTelaDeRotina, acao: string) => void;
}) {
  const pendentes = props.conteudo.sugestoes.filter((sugestao) => !props.tratadas.includes(sugestao.id));
  if (pendentes.length === 0) {
    return <p className="text-sm leading-5 text-foreground">Nenhuma sugestão pendente.</p>;
  }
  return (
    <ul aria-label="Sugestões" className="border border-border bg-card">
      {pendentes.map((sugestao) => (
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
  const [tratadas, setTratadas] = useState<readonly string[]>([]);
  const [decidindo, setDecidindo] = useState<string>();
  const { situacao, enviar } = useEnvio(() => {
    if (decidindo !== undefined) setTratadas([...tratadas, decidindo]);
    setDecidindo(undefined);
    leitura.tentarDeNovo();
  });
  const tratar = (id: string, decisao: 'aceita' | 'recusada', motivo: string | null) => {
    if (gestao.decidirSugestao === undefined) return;
    setDecidindo(id);
    enviar(gestao.decidirSugestao, { id, comando: { decisao, motivo } });
  };
  return (
    <PaginaDaAba
      titulo="Sugestões de correção"
      descricao="Lançamentos que parecem errados, achados pelas regras do Padrão Máxima. Nada muda sem alguém aceitar."
      leitura={leitura}
    >
      {(conteudo) => (
        <>
          <ListaDeSugestoes
            conteudo={conteudo}
            fazendaId={leitura.fazendaId}
            tratadas={tratadas}
            aoAgir={(sugestao, acao) => {
              if (acao === ESTA_CERTO || acao === CORRIGIR) setDialogo({ sugestao, acao });
              else tratar(sugestao.id, 'aceita', null);
            }}
          />
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            “Está certo” pede uma frase de motivo e ensina a regra a não avisar de novo para este lote.
          </p>
          {dialogo === undefined ? null : (
            <DialogoDaSugestao
              dialogo={dialogo}
              aoFechar={() => {
                setDialogo(undefined);
              }}
              aoConfirmar={(motivo) => {
                const escolhido = dialogo;
                setDialogo(undefined);
                tratar(escolhido.sugestao.id, 'recusada', motivo);
              }}
            />
          )}
          <AvisoDoEnvio situacao={situacao} />
        </>
      )}
    </PaginaDaAba>
  );
}
