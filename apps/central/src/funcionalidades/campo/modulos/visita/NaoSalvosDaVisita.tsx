import { useState } from 'react';
import { Link } from 'react-router';
import { useSoNaMemoria } from '../../dados/rascunhosDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { SeloDaRotina } from '../rotina/compartilhado/SeloDaRotina.tsx';
import { AlertaDaVisita } from './AlertaSemGps.tsx';
import { BOTAO_SECUNDARIO } from './classesDaVisita.ts';
import { useDescartarRascunhos, type NaoSalvo } from './naoSalvos.ts';

export function SeloNaoSalvo() {
  return <SeloDaRotina tom="warning" palavra="Não salvo" />;
}

export function AvisoSoNaMemoria({ inicioDaChave }: { readonly inicioDaChave: string }) {
  if (!useSoNaMemoria(inicioDaChave)) return null;
  return (
    <AlertaDaVisita>
      Sem espaço para guardar o que ainda não foi salvo, com a foto. Salve antes de fechar o aplicativo.
    </AlertaDaVisita>
  );
}

function CartaoNaoSalvo({ naoSalvo, visitaId }: { readonly naoSalvo: NaoSalvo; readonly visitaId: string }) {
  const { fazendaId } = useFazendaNoCampo();
  const descartar = useDescartarRascunhos();
  const [passo, setPasso] = useState<'parado' | 'confirmando'>('parado');
  const { titulo, falta, abrir, inicioDaChave } = naoSalvo;
  return (
    <li className="flex flex-col gap-2 border-t border-border pt-3">
      <p className="text-base leading-6 font-semibold break-words">{titulo}</p>
      <p className="text-base leading-6">{falta}</p>
      {abrir === null ? null : (
        <Link
          to={`/campo/${fazendaId}/visita/${visitaId}?${abrir}`}
          aria-label={`Voltar e salvar: ${titulo}`}
          className={BOTAO_SECUNDARIO}
        >
          Voltar e salvar
        </Link>
      )}
      {passo === 'parado' ? (
        <button
          type="button"
          aria-label={`Descartar: ${titulo}`}
          className={BOTAO_SECUNDARIO}
          onClick={() => {
            setPasso('confirmando');
          }}
        >
          Descartar
        </button>
      ) : (
        <button
          type="button"
          aria-label={`Confirmar e descartar: ${titulo}`}
          className={BOTAO_SECUNDARIO}
          onClick={() => {
            descartar(inicioDaChave);
          }}
        >
          Confirmar: apagar o que não foi salvo
        </button>
      )}
    </li>
  );
}

type Props = { readonly naoSalvos: ReadonlyArray<NaoSalvo>; readonly visitaId: string };

export function NaoSalvosDaVisita({ naoSalvos, visitaId }: Props) {
  if (naoSalvos.length === 0) return null;
  return (
    <section aria-label="Falta salvar" className="flex flex-col gap-3 border-2 border-status-warning bg-card p-4">
      <h3 className="font-body text-lg leading-6 font-semibold">Falta salvar</h3>
      <p>
        <SeloNaoSalvo />
      </p>
      <p className="text-base leading-6">Salve ou descarte antes de encerrar a visita.</p>
      <ul className="flex flex-col gap-3">
        {naoSalvos.map((naoSalvo) => (
          <CartaoNaoSalvo key={naoSalvo.inicioDaChave} naoSalvo={naoSalvo} visitaId={visitaId} />
        ))}
      </ul>
    </section>
  );
}
