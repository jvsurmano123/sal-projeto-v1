import type { ProcedimentoOperacional } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import {
  BlocosDoPop,
  popsQueBatem,
  referenciaDoPop,
  temasDosPops,
  type PopsPublicados,
  type TemaDaAjuda,
} from '../../ajuda-da-tela';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura, Entrada, useLeitura, Vazio } from '../../comum';

export const prancheta = 'T-410' as const;

const CONTATO = 'Não achou? Use “Reportar problema” no topo de qualquer tela: o time técnico responde aqui no app.';

function PerguntaDoPop({ pop, versao }: { readonly pop: ProcedimentoOperacional; readonly versao: number | null }) {
  return (
    <details className="border-t border-border py-2 text-sm">
      <summary className="min-h-11 cursor-pointer font-medium md:min-h-8">{pop.titulo}</summary>
      <div className="flex flex-col gap-3 pt-2">
        <p className="text-xs leading-4 text-muted-foreground tabular-nums">{referenciaDoPop(pop, versao)}</p>
        <BlocosDoPop blocos={pop.blocos} densidade="escritorio" />
      </div>
    </details>
  );
}

function TemaDaAjudaDoConsultor(props: {
  readonly tema: TemaDaAjuda;
  readonly termo: string;
  readonly versao: number | null;
}) {
  const pops = popsQueBatem(props.tema.pops, props.termo);
  if (pops.length === 0) return null;
  return (
    <Cartao titulo={props.tema.titulo}>
      {pops.map((pop) => (
        <PerguntaDoPop key={pop.codigo} pop={pop} versao={props.versao} />
      ))}
    </Cartao>
  );
}

function CorpoDaAjuda({ publicados }: { readonly publicados: PopsPublicados }) {
  const [termo, setTermo] = useState('');
  if (publicados.pops.length === 0) {
    return <Vazio titulo="Ainda sem passo a passo publicado">{CONTATO}</Vazio>;
  }
  const temas = temasDosPops(publicados.pops);
  const achou = popsQueBatem(publicados.pops, termo).length > 0;
  return (
    <>
      <Entrada rotulo="Buscar na ajuda" type="search" valor={termo} aoMudar={setTermo} />
      {achou ? (
        temas.map((tema) => (
          <TemaDaAjudaDoConsultor key={tema.id} tema={tema} termo={termo} versao={publicados.versao} />
        ))
      ) : (
        <Vazio titulo="Nenhuma pergunta encontrada">Tente outra palavra.</Vazio>
      )}
      <Cartao titulo="Não achou?">
        <p className="text-sm">{CONTATO}</p>
      </Cartao>
    </>
  );
}

export function TelaAjuda() {
  const { ajuda } = useCasosDeUso();
  const leitura = useLeitura(ajuda.lerPopsPublicados);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Planejamento e apoio" titulo="Ajuda">
        Passo a passo dos POPs publicados pela Máxima.
      </CabecalhoDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo Ajuda…">
        {(publicados) => <CorpoDaAjuda publicados={publicados} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
