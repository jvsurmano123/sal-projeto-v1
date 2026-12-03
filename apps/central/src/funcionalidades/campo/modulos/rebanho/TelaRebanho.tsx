import { cabecasDoLote, sugestoesDeCategoria, type DecisaoDeAutorizacao } from '@central/dominio';
import { Info } from 'lucide-react';
import { numero } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { AcoesDoRebanho } from './componentes/AcoesDoRebanho.tsx';
import { LotesDoRetiro } from './componentes/LotesDoRetiro.tsx';
import { useDecisaoDaAcao } from './useDecisaoDaAcao.ts';
import { useLotesDoRebanho } from './useLotesDoRebanho.ts';

export const prancheta = 'T-540' as const;

type PropsAvisoDoPerfil = {
  readonly comercio: DecisaoDeAutorizacao | null;
  readonly transferencia: DecisaoDeAutorizacao | null;
};

function AvisoDoPerfil({ comercio, transferencia }: PropsAvisoDoPerfil) {
  const semComercio = comercio === null;
  const viraPedido = transferencia === 'pode_com_aprovacao';
  if (!semComercio && !viraPedido) return null;
  return (
    <p className="flex items-start gap-2 bg-secondary p-3 text-base leading-5">
      <Info aria-hidden="true" size={20} className="shrink-0" />
      <span>
        {semComercio ? 'Compra, venda e abate não aparecem para o seu perfil. ' : null}
        {viraPedido ? (
          <>
            Sua transferência vira <strong>pedido</strong> para aprovação.
          </>
        ) : null}
      </span>
    </p>
  );
}

export function TelaRebanho() {
  const { campo, fazendaId } = useFazendaNoCampo();
  const { lotes, retiroNome } = useLotesDoRebanho();
  const comercio = useDecisaoDaAcao('comprar_vender_ou_abater');
  const transferencia = useDecisaoDaAcao('transferir_entre_pastos');
  const cabecas = lotes.reduce((soma, lote) => soma + cabecasDoLote(lote), 0);
  const ids = lotes.map(({ id }) => id);
  const sugestoes = sugestoesDeCategoria(campo.foto, campo.hoje).filter(({ lote }) => ids.includes(lote.id)).length;
  return (
    <TelaDoCampo
      titulo="Rebanho"
      subtitulo={`${retiroNome ?? 'Todos os retiros'} · ${numero(cabecas)} cab em ${String(lotes.length)} lotes`}
    >
      <section className="flex flex-col gap-2">
        <h2 className="font-body text-base leading-5.5 font-semibold">O que aconteceu?</h2>
        <AcoesDoRebanho base={`/campo/${fazendaId}/rebanho`} comComercio={comercio !== null} sugestoes={sugestoes} />
      </section>
      <AvisoDoPerfil comercio={comercio} transferencia={transferencia} />
      <LotesDoRetiro foto={campo.foto} lotes={lotes} fila={campo.fila} />
    </TelaDoCampo>
  );
}
