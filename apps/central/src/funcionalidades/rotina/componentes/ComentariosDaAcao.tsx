import { sucesso, type AcaoDoPlano, type ComentarioDaAcao } from '@central/dominio';
import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import {
  AvisoDoEnvio,
  ConteudoDaLeitura,
  diaEHora,
  Gaveta,
  TextoLongo,
  useEnvio,
  useLeitura,
} from '../../comum';

type Props = {
  readonly acao: AcaoDoPlano;
  readonly aoFechar: () => void;
};

const VAZIO: ReadonlyArray<ComentarioDaAcao> = [];

function nomeDoAutor(comentario: ComentarioDaAcao, nomes: ReadonlyArray<{ usuarioId: string; nome: string }>): string {
  return nomes.find(({ usuarioId }) => usuarioId === comentario.autorId)?.nome ?? 'Equipe';
}

export function ComentariosDaAcao({ acao, aoFechar }: Props) {
  const { gestao } = useCasosDeUso();
  const [texto, setTexto] = useState('');
  const leitura = useLeitura(
    useCallback(async () => (await gestao.lerComentarios?.(acao.id)) ?? sucesso(VAZIO), [gestao, acao.id]),
  );
  const nomes = useLeitura(useCallback(() => gestao.lerNomes(acao.fazendaId), [gestao, acao.fazendaId]));
  const { situacao, enviar } = useEnvio(() => {
    setTexto('');
    leitura.atualizar();
  });
  const nomesCarregados = nomes.situacao.tipo === 'pronta' ? nomes.situacao.valor : [];
  const comentar = () => {
    const canal = gestao.enviarComentario;
    if (canal === undefined) return;
    const id = gestao.novoId();
    enviar(canal, { id, comando: { tipo: 'criar', comentario: { id, acaoId: acao.id, texto } } });
  };
  return (
    <Gaveta titulo={`Comentários · ${acao.titulo}`} aoFechar={aoFechar}>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os comentários">
        {(comentarios) =>
          comentarios.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum comentário ainda.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {comentarios.map((comentario) => (
                <li key={comentario.id} className="flex flex-col gap-0.5 border-b border-border pb-3 last:border-b-0">
                  <span className="text-[13px] font-semibold text-foreground">
                    {nomeDoAutor(comentario, nomesCarregados)}
                  </span>
                  <span className="text-[13px] text-muted-foreground">{diaEHora(comentario.criadoEm)}</span>
                  <p className="text-sm text-foreground">{comentario.texto}</p>
                </li>
              ))}
            </ul>
          )
        }
      </ConteudoDaLeitura>
      <div className="flex flex-col gap-3">
        <TextoLongo rotulo="Comentário" valor={texto} aoMudar={setTexto} />
        <div className="flex justify-end">
          <Botao
            disabled={texto.trim() === '' || situacao.tipo === 'enviando'}
            onClick={comentar}
          >
            Comentar
          </Botao>
        </div>
        <AvisoDoEnvio situacao={situacao} />
      </div>
    </Gaveta>
  );
}
