import { Component, type ReactNode } from 'react';
import type { RastreadorDeErros } from '@central/aplicacao';
import { contextoDaRota } from './contextoDoErro.ts';
import { useRastreio } from './rastreioDaTela.tsx';
import { TelaDeErro } from './telaDeErro.tsx';

type Props = { readonly rastreio: RastreadorDeErros; readonly children: ReactNode };

type Estado = { readonly erro: unknown; readonly codigo: string | undefined };

const SEM_ERRO: Estado = { erro: undefined, codigo: undefined };

export function LimiteDeErro({ children }: { readonly children: ReactNode }) {
  const rastreio = useRastreio();
  return <LimiteDaArvore rastreio={rastreio}>{children}</LimiteDaArvore>;
}

class LimiteDaArvore extends Component<Props, Estado> {
  override state: Estado = SEM_ERRO;

  static getDerivedStateFromError(erro: unknown): Partial<Estado> {
    return { erro };
  }

  override componentDidCatch(erro: unknown): void {
    void this.props.rastreio.capturar(erro, contextoDaRota([], window.location.pathname)).then((codigo) => {
      this.setState({ codigo });
    });
  }

  override render(): ReactNode {
    if (this.state.erro === undefined) return this.props.children;
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background p-6 font-body text-foreground">
        <TelaDeErro aoTentarDeNovo={this.tentarDeNovo} codigo={this.state.codigo} />
      </main>
    );
  }

  private readonly tentarDeNovo = () => {
    this.setState(SEM_ERRO);
  };
}
