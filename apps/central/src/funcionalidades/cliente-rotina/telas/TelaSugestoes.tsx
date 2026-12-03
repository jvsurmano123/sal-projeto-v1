import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CORRIGIR, DialogoDaSugestao, ESTA_CERTO, type DialogoDeSugestao } from '../componentes/DialogoDaSugestao.tsx';
import { LinhaDaSugestao } from '../componentes/LinhaDaSugestao.tsx';

export const prancheta = 'T-264' as const;

export function TelaSugestoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.sugestoes);
  const [dialogo, setDialogo] = useState<DialogoDeSugestao>();
  const [tratadas, setTratadas] = useState<readonly string[]>([]);
  const { aviso, simular } = useSimulacaoDeGravacao();
  const tratar = (id: string) => {
    setTratadas([...tratadas, id]);
    simular();
  };
  return (
    <PaginaDaAba
      sobretitulo="T-264"
      titulo="Sugestões de correção"
      descricao="Lançamentos que parecem errados, achados pelas regras do Padrão Máxima e pela IA. Nada muda sem alguém aceitar."
      leitura={leitura}
    >
      {(conteudo) => {
        const pendentes = conteudo.sugestoes.filter((sugestao) => !tratadas.includes(sugestao.id));
        return (
          <>
            {pendentes.length === 0 ? (
              <p className="text-sm leading-5 text-foreground">Nenhuma sugestão pendente.</p>
            ) : (
              <ul aria-label="Sugestões" className="border border-border bg-card">
                {pendentes.map((sugestao) => (
                  <LinhaDaSugestao
                    key={sugestao.id}
                    fazendaId={leitura.fazendaId}
                    sugestao={sugestao}
                    aoAgir={(acao) => {
                      if (acao === ESTA_CERTO || acao === CORRIGIR) setDialogo({ sugestao, acao });
                      else tratar(sugestao.id);
                    }}
                  />
                ))}
              </ul>
            )}
            <p className="text-[13px] leading-[18px] text-muted-foreground">
              “Está certo” pede uma frase de motivo e ensina a regra a não avisar de novo para este lote.
            </p>
            {dialogo === undefined ? null : (
              <DialogoDaSugestao
                dialogo={dialogo}
                aoFechar={() => {
                  setDialogo(undefined);
                }}
                aoConfirmar={() => {
                  setDialogo(undefined);
                  tratar(dialogo.sugestao.id);
                }}
              />
            )}
            {aviso}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
