import type { ForrageirasVigentes } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { usePapeisDaSessao } from '../../acesso';
import { CabecalhoDaPagina, ehDiretoriaTecnica, MolduraDaPagina, TelaSemPermissao } from '../../casca';
import { AvisoDoResultado } from '../componentes/AvisoDoResultado.tsx';
import { ComoViraSuporte } from '../componentes/ComoViraSuporte.tsx';
import { EditorDeForrageiras } from '../componentes/EditorDeForrageiras.tsx';
import { EsperaDaTela, FalhaDaTela, SemVersaoPublicada } from '../componentes/EstadosDaTela.tsx';
import { emPercentual, formatarDia, formatarNumero, textoDeQuantidade } from '../componentes/formatos.ts';
import { TabelaDeForrageiras } from '../componentes/TabelaDeForrageiras.tsx';
import { useAcoesDoEditor } from '../dados/useAcoesDoEditor.ts';
import { useForrageiras } from '../dados/useForrageiras.ts';

export const prancheta = 'T-602' as const;

function BarraDaVersaoPublicada(props: { readonly forrageiras: ForrageirasVigentes; readonly aoCriar: () => void }) {
  const { forrageiras } = props;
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
      <Botao variante="secundario" onClick={props.aoCriar}>
        Criar rascunho v{forrageiras.versao + 1}
      </Botao>
    </div>
  );
}

function VersaoPublicadaEmLeitura(props: { readonly forrageiras: ForrageirasVigentes; readonly aoCriar: () => void }) {
  const { forrageiras } = props;
  const ofAguas = formatarNumero(emPercentual(forrageiras.manejo.ofertaDeForragemNasAguas), 1);
  return (
    <>
      <BarraDaVersaoPublicada forrageiras={forrageiras} aoCriar={props.aoCriar} />
      <TabelaDeForrageiras linhas={forrageiras.linhas} tituloDoSuporte={`Suporte águas · seca (OF ${ofAguas}%)`} />
      <p className="text-[13px] leading-5 text-muted-foreground">
        Produção potencial em kg MS/ha/ano, diferimento em kg MS/ha, densidade em kg MS/cm e suporte calculado em kg
        PV/ha. Versão publicada em leitura. "Criar rascunho v{forrageiras.versao + 1}" abre a mesma tabela editável.
        Cada pasto usa a linha da sua forrageira; o consultor só ajusta um pasto que foge do padrão, com justificativa
        (T-281, D-048). O suporte é só leitura: vem da produção, do diferimento e da oferta de forragem de "Parâmetros
        de manejo" (D-911, D-916).
      </p>
    </>
  );
}

function SemTabelaPublicada() {
  return (
    <SemVersaoPublicada titulo="Nenhuma tabela de forrageiras publicada">
      A primeira versão vem da planilha "Manejo de Pastagem" na importação do Núcleo, junto com os parâmetros de manejo.
    </SemVersaoPublicada>
  );
}

function ConteudoDasForrageiras() {
  const forrageiras = useForrageiras();
  const acoes = useAcoesDoEditor(forrageiras);
  const [rascunhoAbertoNaVersao, setRascunhoAbertoNaVersao] = useState<number | null>(null);
  const { leitura } = forrageiras;
  if (leitura.tipo === 'carregando') return <EsperaDaTela rotulo="Abrindo as forrageiras…" />;
  if (leitura.tipo === 'falhou') {
    const { codigo } = leitura.erro;
    if (codigo === 'forrageiras_sem_versao_publicada' || codigo === 'padrao_sem_versao_publicada') {
      return <SemTabelaPublicada />;
    }
    return <FalhaDaTela erro={leitura.erro} oQue="A tabela de forrageiras" aoTentarDeNovo={forrageiras.tentarDeNovo} />;
  }
  const vigentes = leitura.valor;
  const editando = rascunhoAbertoNaVersao === vigentes.versao || vigentes.documento.rascunho !== null;
  return (
    <>
      <AvisoDoResultado resultado={acoes.resultado} aoTentarDeNovo={acoes.voltarAoSinal} />
      {editando ? (
        <EditorDeForrageiras
          key={vigentes.versao}
          forrageiras={vigentes}
          acaoEmAndamento={acoes.acao}
          conexao={acoes.conexao}
          aoSalvar={acoes.salvar}
          aoPublicar={acoes.publicar}
        />
      ) : (
        <VersaoPublicadaEmLeitura
          forrageiras={vigentes}
          aoCriar={() => {
            setRascunhoAbertoNaVersao(vigentes.versao);
          }}
        />
      )}
      <ComoViraSuporte forrageiras={vigentes} />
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
