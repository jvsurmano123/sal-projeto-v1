import { Gaveta } from '../../comum';
import type { ChamadoDoSuporte } from '../tipos.ts';
import { CapturaDoChamado, DadosTecnicos, RespostaDada, ResumoDoChamado } from './DadosDoChamado.tsx';
import { RespostaDoChamado } from './RespostaDoChamado.tsx';
import { SeloDoChamado } from './SeloDoChamado.tsx';

export function DetalheDoChamado(props: {
  readonly chamado: ChamadoDoSuporte | undefined;
  readonly aoFechar: () => void;
  readonly aoResponder: () => void;
}) {
  const { chamado } = props;
  if (chamado === undefined) {
    return (
      <Gaveta titulo="Chamado não encontrado" aoFechar={props.aoFechar}>
        <p className="text-sm text-muted-foreground">Este chamado não está na fila. Volte à fila e atualize a tela.</p>
      </Gaveta>
    );
  }
  return (
    <Gaveta titulo={`Chamado de ${chamado.autorNome}`} aoFechar={props.aoFechar}>
      <SeloDoChamado situacao={chamado.situacao} />
      <ResumoDoChamado chamado={chamado} />
      <CapturaDoChamado chamadoId={chamado.id} />
      <DadosTecnicos tecnicos={chamado.dadosTecnicos} />
      {chamado.resposta === null ? (
        <RespostaDoChamado chamadoId={chamado.id} aoResponder={props.aoResponder} />
      ) : (
        <RespostaDada resposta={chamado.resposta} />
      )}
    </Gaveta>
  );
}
