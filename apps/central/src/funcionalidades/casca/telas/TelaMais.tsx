import { LogOut, Settings } from 'lucide-react';
import { podeAbrirArea } from '@central/dominio';
import { BotaoSair, usePapeisDaSessao } from '../../acesso';
import { CAMINHOS_DA_MAXIMA, PADROES_DO_MENU } from '../caminhos.ts';
import { GrupoDeLinks } from '../componentes/GrupoDeLinks.tsx';
import { CabecalhoDaPagina, MolduraDaPagina } from '../componentes/Pagina.tsx';
import { gruposDoMenu } from '../menusDaMaxima.ts';

export const prancheta = 'S-02' as const;

export function TelaMais() {
  const papeis = usePapeisDaSessao();
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina titulo="Mais" />
      {gruposDoMenu(papeis).map(({ titulo, itens }) => (
        <GrupoDeLinks key={titulo} titulo={titulo} itens={itens} />
      ))}
      {podeAbrirArea(papeis, 'padroes') ? (
        <GrupoDeLinks
          titulo="Padrões Máxima"
          itens={PADROES_DO_MENU.map((padrao) => ({ ...padrao, icone: Settings }))}
        />
      ) : null}
      <GrupoDeLinks
        titulo="Conta"
        itens={[{ para: CAMINHOS_DA_MAXIMA.perfil, rotulo: 'Perfil e preferências', icone: Settings }]}
      />
      <div className="flex items-center gap-3">
        <LogOut aria-hidden="true" className="size-5 text-destructive" />
        <BotaoSair />
      </div>
    </MolduraDaPagina>
  );
}
