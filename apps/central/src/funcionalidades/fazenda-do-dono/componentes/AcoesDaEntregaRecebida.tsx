import { Botao } from '@central/ui';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { LinkParaCopiar, textoDaFalhaDoLink, type LinkGerado } from '../../entrega/index.ts';
import type { EntregaRecebida } from '../tipos.ts';
import { AvisoDaNota, EscalaRapida, useNotaRapida } from './NotaRapida.tsx';
import { usePermissoes } from './TelaDaFazenda.tsx';

type SituacaoDoLink =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'gerando' }
  | { readonly tipo: 'gerado'; readonly link: LinkGerado }
  | { readonly tipo: 'falhou'; readonly texto: string };

export function LinkDaEntregaRecebida({ entrega }: { readonly entrega: EntregaRecebida }) {
  const { exemplos } = useCasosDeUso();
  const [situacao, setSituacao] = useState<SituacaoDoLink>({ tipo: 'parado' });
  const gerar = () => {
    setSituacao({ tipo: 'gerando' });
    void exemplos.fazenda.gerarLinkDaEntrega(entrega.id).then((resultado) => {
      setSituacao(
        resultado.ok
          ? { tipo: 'gerado', link: resultado.valor }
          : { tipo: 'falhou', texto: textoDaFalhaDoLink(resultado.erro, 'gerar') },
      );
    });
  };
  return (
    <div className="flex flex-col gap-2">
      <Botao
        variante="secundario"
        className="justify-center"
        aria-label={`Gerar link de ${entrega.titulo}`}
        carregando={situacao.tipo === 'gerando'}
        textoCarregando="Gerando o link…"
        onClick={gerar}
      >
        <Link2 aria-hidden="true" className="size-4" />
        Gerar link
      </Botao>
      {situacao.tipo === 'gerado' ? <LinkParaCopiar titulo={entrega.titulo} link={situacao.link} /> : null}
      {situacao.tipo === 'falhou' ? (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          {situacao.texto}
        </p>
      ) : null}
    </div>
  );
}

export function NotaDaEntregaRecebida({ entrega }: { readonly entrega: EntregaRecebida }) {
  const { fazenda } = usePermissoes();
  const { situacao, responder } = useNotaRapida({
    fazendaId: fazenda.fazendaId,
    eventoTipo: 'entrega',
    eventoId: entrega.id,
  });
  if (situacao.tipo === 'gravada') {
    return (
      <p role="status" className="border-t border-border pt-3.5 text-sm leading-5 font-medium text-foreground">
        {`Obrigado! Nota ${String(situacao.nota ?? '')} enviada para a gestão da Máxima.`}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3.5">
      <p className="text-sm leading-[18px] font-medium">Esta entrega ajudou?</p>
      <EscalaRapida
        titulo={entrega.titulo}
        ocupada={situacao.tipo === 'enviando' ? 'sim' : 'nao'}
        aoNotar={responder}
      />
      <AvisoDaNota situacao={situacao} />
      <p className="text-xs leading-4 text-muted-foreground">Só a gestão da Máxima vê a sua nota.</p>
    </div>
  );
}
