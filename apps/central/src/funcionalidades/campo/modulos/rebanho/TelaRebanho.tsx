import {
  cabecasDoLote,
  paraInstante,
  sugestoesDeCategoria,
  transferenciasPendentes,
  transferenciasQueRecebe,
  type DecisaoDeAutorizacao,
} from '@central/dominio';
import { Info } from 'lucide-react';
import { Link } from 'react-router';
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
            Sua transferência vai direto dentro do mesmo retiro; entre retiros vira <strong>pedido</strong> para
            aprovação.
          </>
        ) : null}
      </span>
    </p>
  );
}

export function TelaRebanho() {
  const { campo, fazendaId, perfil } = useFazendaNoCampo();
  const { lotes, partindo, chegando, retiroNome } = useLotesDoRebanho();
  const comercio = useDecisaoDaAcao('comprar_vender_ou_abater');
  const transferencia = useDecisaoDaAcao('transferir_entre_pastos');
  const ficam = partindo.filter(({ ficamNaOrigem }) => ficamNaOrigem > 0);
  const cabecas =
    lotes.reduce((soma, lote) => soma + cabecasDoLote(lote), 0) +
    ficam.reduce((soma, { ficamNaOrigem }) => soma + ficamNaOrigem, 0);
  const ids = lotes.map(({ id }) => id);
  const sugestoes = sugestoesDeCategoria(campo.foto, campo.hoje).filter(({ lote }) => ids.includes(lote.id)).length;
  const pendentes = transferenciasQueRecebe({
    usuario: perfil.usuario,
    fazendaId,
    pacote: campo.foto,
    pendentes: transferenciasPendentes(campo.foto),
    agora: paraInstante(Date.parse(campo.foto.geradoEm)),
  }).length;
  return (
    <TelaDoCampo
      titulo="Rebanho"
      subtitulo={`${retiroNome ?? 'Todos os retiros'} · ${numero(cabecas)} cab em ${String(lotes.length + ficam.length)} lotes`}
    >
      <section className="flex flex-col gap-2">
        <h2 className="font-body text-base leading-5.5 font-semibold">O que aconteceu?</h2>
        <AcoesDoRebanho base={`/campo/${fazendaId}/rebanho`} comComercio={comercio !== null} sugestoes={sugestoes} />
      </section>
      {pendentes > 0 ? (
        <Link
          to={`/campo/${fazendaId}/rebanho/transferencias`}
          className="flex min-h-14 items-center justify-between gap-2 border-2 border-foreground bg-card px-3.5 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Gado chegando
          <span className="rounded-[3px] bg-status-info-soft px-2 py-0.5 text-base font-semibold text-status-info">
            {`${String(pendentes)} para aprovar`}
          </span>
        </Link>
      ) : null}
      <AvisoDoPerfil comercio={comercio} transferencia={transferencia} />
      <LotesDoRetiro foto={campo.foto} lotes={lotes} fila={campo.fila} aCaminho={{ partindo, chegando }} />
    </TelaDoCampo>
  );
}
