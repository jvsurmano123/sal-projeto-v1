import { Botao, SeloDeStatus } from '@central/ui';
import { BellOff, Share, Smartphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao } from '../../comum';
import { useAvisoNoAparelho, type EstadoDoAvisoNoAparelho } from '../dados/useAvisoNoAparelho.ts';
import type { OrigemDasPreferencias } from '../dados/usePreferenciasDaConta.ts';
import type { AvisoNoAparelho } from '../portas.ts';

function Texto({ children }: { readonly children: ReactNode }) {
  return <p className="text-sm leading-5 text-foreground">{children}</p>;
}

function AvisoDiscreto(props: { readonly tom: 'info' | 'warning'; readonly children: ReactNode }) {
  const cor =
    props.tom === 'info' ? 'border-status-info bg-status-info-soft' : 'border-status-warning bg-status-warning-soft';
  return (
    <div className={`flex flex-col gap-2 border-l-3 p-3 text-sm leading-5 text-foreground ${cor}`}>
      {props.children}
    </div>
  );
}

function InstalarNoIphone() {
  return (
    <AvisoDiscreto tom="info">
      <p className="flex items-center gap-2 font-semibold">
        <Smartphone aria-hidden="true" className="size-5 shrink-0" />
        Instale a Central para receber avisos no iPhone
      </p>
      <p>No iPhone e no iPad, o aviso só chega com a Central na tela de início (iOS 16.4 ou mais novo).</p>
      <ol className="flex list-decimal flex-col gap-1 pl-5">
        <li>
          No Safari, toque em Compartilhar <Share aria-hidden="true" className="inline size-4" /> na barra de baixo.
        </li>
        <li>Escolha “Adicionar à Tela de Início” e confirme.</li>
        <li>Abra a Central pelo ícone novo e volte a esta tela para ligar os avisos.</li>
      </ol>
    </AvisoDiscreto>
  );
}

function Bloqueado() {
  return (
    <AvisoDiscreto tom="warning">
      <p className="flex items-center gap-2 font-semibold">
        <BellOff aria-hidden="true" className="size-5 shrink-0" />
        Avisos bloqueados neste navegador
      </p>
      <p>Enquanto isso, os avisos chegam por e-mail e ficam aqui na Central.</p>
      <p>
        Para ligar, abra as configurações do site (o cadeado ao lado do endereço), permita as notificações e volte a
        esta tela.
      </p>
    </AvisoDiscreto>
  );
}

function CorpoDoEstado(props: {
  readonly estado: EstadoDoAvisoNoAparelho;
  readonly mudando: 'sim' | 'nao';
  readonly ligar: () => void;
  readonly desligar: () => void;
}) {
  switch (props.estado) {
    case 'lendo':
      return <p className="text-sm text-muted-foreground">Conferindo este aparelho…</p>;
    case 'sem_suporte':
      return (
        <>
          <SeloDeStatus estado="offline" palavra="Sem suporte" />
          <Texto>Este navegador não recebe avisos. Eles chegam por e-mail e ficam aqui na Central.</Texto>
        </>
      );
    case 'instalar_no_iphone':
      return <InstalarNoIphone />;
    case 'indisponivel':
      return (
        <>
          <SeloDeStatus estado="offline" palavra="Indisponível" />
          <Texto>O aviso no celular ainda não está disponível neste ambiente. Os avisos seguem por e-mail.</Texto>
        </>
      );
    case 'bloqueado':
      return <Bloqueado />;
    case 'ligado':
      return (
        <>
          <SeloDeStatus estado="ok" palavra="Ligado" />
          <Texto>Avisos ligados neste aparelho.</Texto>
          <div>
            <Botao
              variante="secundario"
              carregando={props.mudando === 'sim'}
              textoCarregando="Desligando…"
              onClick={props.desligar}
            >
              Desligar neste aparelho
            </Botao>
          </div>
        </>
      );
    case 'desligado':
      return (
        <>
          <Texto>Receba neste aparelho os avisos marcados para push, mesmo com a Central fechada.</Texto>
          <div>
            <Botao carregando={props.mudando === 'sim'} textoCarregando="Ligando…" onClick={props.ligar}>
              Ligar avisos neste aparelho
            </Botao>
          </div>
        </>
      );
  }
}

export function PainelDoAvisoNesteAparelho(props: {
  readonly aviso: AvisoNoAparelho;
  readonly origem: OrigemDasPreferencias;
}) {
  const { estado, mensagem, mudando, ligar, desligar } = useAvisoNoAparelho(props.aviso, props.origem);
  return (
    <Cartao titulo="Aviso neste aparelho">
      <CorpoDoEstado estado={estado} mudando={mudando} ligar={ligar} desligar={desligar} />
      {mensagem === null ? null : (
        <p
          role="status"
          className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5 text-foreground"
        >
          {mensagem}
        </p>
      )}
    </Cartao>
  );
}

export function CartaoDoAvisoNesteAparelho({ origem }: { readonly origem: OrigemDasPreferencias }) {
  const { avisoNoAparelho } = useCasosDeUso();
  return <PainelDoAvisoNesteAparelho aviso={avisoNoAparelho} origem={origem} />;
}
