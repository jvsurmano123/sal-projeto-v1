import type { ForrageirasVigentes } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Check } from 'lucide-react';
import { useId } from 'react';
import { usePapeisDaSessao } from '../../acesso';
import { CabecalhoDaPagina, ehDiretoriaTecnica, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import { ComoViraSuporte } from '../componentes/ComoViraSuporte.tsx';
import { EsperaDaTela, FalhaDaTela, SemVersaoPublicada } from '../componentes/EstadosDaTela.tsx';
import { emPercentual, formatarDia, formatarNumero, textoDeQuantidade } from '../componentes/formatos.ts';
import { TabelaDeForrageiras } from '../componentes/TabelaDeForrageiras.tsx';
import { useForrageiras } from '../dados/useForrageiras.ts';

export const prancheta = 'T-602' as const;

function BarraDaVersaoPublicada({ forrageiras }: { readonly forrageiras: ForrageirasVigentes }) {
  const idDoMotivo = useId();
  return (
    <div className="flex flex-wrap items-center gap-3 border border-border bg-card px-4 py-3">
      <span className="inline-flex items-center gap-1 rounded-[3px] bg-status-ok-soft px-2 py-0.5 text-xs leading-4 font-semibold text-status-ok">
        <Check aria-hidden="true" className="size-3.5" />
        Publicado v{forrageiras.versao}
      </span>
      <span className="grow text-sm leading-5 text-foreground tabular-nums">
        {formatarDia(forrageiras.vigenteDesde)} ·{' '}
        {textoDeQuantidade(forrageiras.linhas.length, 'forrageira', 'forrageiras')} · cálculo vivo
      </span>
      <span id={idDoMotivo} className="text-[13px] leading-4 text-muted-foreground">
        A edição das forrageiras entra na próxima entrega.
      </span>
      <Botao variante="secundario" disabled aria-describedby={idDoMotivo}>
        Criar rascunho v{forrageiras.versao + 1}
      </Botao>
    </div>
  );
}

function ConteudoDasForrageiras() {
  const { leitura, tentarDeNovo } = useForrageiras();
  if (leitura.tipo === 'carregando') return <EsperaDaTela rotulo="Abrindo as forrageiras…" />;
  if (leitura.tipo === 'falhou') {
    if (
      leitura.erro.codigo === 'forrageiras_sem_versao_publicada' ||
      leitura.erro.codigo === 'padrao_sem_versao_publicada'
    ) {
      return (
        <SemVersaoPublicada titulo="Nenhuma tabela de forrageiras publicada">
          A primeira versão vem da planilha "Manejo de Pastagem" na importação do Núcleo, junto com os parâmetros de
          manejo.
        </SemVersaoPublicada>
      );
    }
    return <FalhaDaTela erro={leitura.erro} oQue="A tabela de forrageiras" aoTentarDeNovo={tentarDeNovo} />;
  }
  const forrageiras = leitura.valor;
  const ofAguas = formatarNumero(emPercentual(forrageiras.manejo.ofertaDeForragemNasAguas), 1);
  return (
    <>
      <BarraDaVersaoPublicada forrageiras={forrageiras} />
      <TabelaDeForrageiras linhas={forrageiras.linhas} tituloDoSuporte={`Suporte águas · seca (OF ${ofAguas}%)`} />
      <p className="text-[13px] leading-5 text-muted-foreground">
        Produção potencial em kg MS/ha/ano, diferimento em kg MS/ha, densidade em kg MS/cm e suporte calculado em kg
        PV/ha. Versão publicada em leitura. Cada pasto usa a linha da sua forrageira; o consultor só ajusta um pasto que
        foge do padrão, com justificativa (T-281, D-048). O suporte é só leitura: vem da produção, do diferimento e da
        oferta de forragem de "Parâmetros de manejo" (D-911, D-916).
      </p>
      <ComoViraSuporte forrageiras={forrageiras} />
    </>
  );
}

export function TelaForrageiras() {
  const papeis = usePapeisDaSessao();
  if (!ehDiretoriaTecnica(papeis)) {
    return (
      <TelaSemPermissao titulo="Os Padrões Máxima são da diretoria técnica">
        Só a diretoria técnica mantém os padrões. Se um padrão precisar mudar, fale com ela.
      </TelaSemPermissao>
    );
  }
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Padrões Máxima › T-602 · Forrageiras" titulo="Forrageiras e produção de capim" />
      <ConteudoDasForrageiras />
    </MolduraDaPagina>
  );
}
