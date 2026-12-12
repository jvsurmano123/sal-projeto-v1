import { podeAbrirArea } from '@central/dominio';
import { Menu } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Outlet } from 'react-router';
import { usePapeisDaSessao } from '../../acesso';
import { CAMINHOS_DA_MAXIMA } from '../caminhos.ts';
import { ApoioDaTela } from '../componentes/ApoioDaTela.tsx';
import { BarraInferior } from '../componentes/BarraInferior.tsx';
import { BarraSuperior } from '../componentes/BarraSuperior.tsx';
import { FaixaDoAmbienteDeValidacao } from '../componentes/FaixaDoAmbienteDeValidacao.tsx';
import type { ModoDoMenu } from '../componentes/ItemDoMenu.tsx';
import { MenuLateral, type VarianteDoMenu } from '../componentes/MenuLateral.tsx';
import { atalhosDoCelular } from '../menusDaMaxima.ts';
import { ProvedorDaRegiaoDaDiretoria } from '../regiaoDaDiretoria.tsx';

export const prancheta = 'S-01' as const;

export function PularParaOConteudo() {
  return (
    <a
      href="#conteudo"
      className="sr-only z-30 bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      Pular para o conteúdo
    </a>
  );
}

export function CascaDoPc({
  contadorDaCarteira,
  variante = 'nucleo',
}: {
  readonly contadorDaCarteira?: ReactNode;
  readonly variante?: VarianteDoMenu;
}) {
  const [modo, setModo] = useState<ModoDoMenu>('aberto');
  const papeis = usePapeisDaSessao();
  const completo = variante === 'completo';
  return (
    <ProvedorDaRegiaoDaDiretoria>
      <div className="flex min-h-dvh bg-background font-body text-foreground">
        <PularParaOConteudo />
        <MenuLateral
          modo={modo}
          aoAlternar={() => {
            setModo((anterior) => (anterior === 'aberto' ? 'recolhido' : 'aberto'));
          }}
          contadorDaCarteira={contadorDaCarteira}
          variante={variante}
        />
        <div className="flex min-w-0 grow flex-col">
          <FaixaDoAmbienteDeValidacao />
          {completo && podeAbrirArea(papeis, 'rotina') ? (
            <BarraSuperior
              busca={CAMINHOS_DA_MAXIMA.busca}
              rotuloDaBusca="Buscar cliente, fazenda, lote, pasto, entrega…"
              assistente={CAMINHOS_DA_MAXIMA.assistente}
              notificacoes={CAMINHOS_DA_MAXIMA.notificacoes}
              apoio={<ApoioDaTela densidade="escritorio" />}
            />
          ) : (
            <div className="flex justify-end border-b border-border px-4 py-2 md:px-8">
              <ApoioDaTela densidade="escritorio" />
            </div>
          )}
          <main
            id="conteudo"
            tabIndex={-1}
            className={`min-w-0 grow focus-visible:outline-none ${completo ? 'pb-16 md:pb-0' : ''}`}
          >
            <Outlet />
          </main>
        </div>
        {completo ? (
          <BarraInferior
            itens={[...atalhosDoCelular(papeis), { para: CAMINHOS_DA_MAXIMA.mais, rotulo: 'Mais', icone: Menu }]}
          />
        ) : null}
      </div>
    </ProvedorDaRegiaoDaDiretoria>
  );
}
