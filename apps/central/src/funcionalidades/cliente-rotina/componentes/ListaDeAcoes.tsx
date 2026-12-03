import type { AcaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao, type EstadoDoSelo } from '@central/ui';
import { useState } from 'react';
import { FiltroPorChips } from '../../cliente/index.ts';
import { TextoDaSituacao } from './TextoDaSituacao.tsx';

type Filtro = 'todas' | AcaoDaTelaDeRotina['situacao'];

const ESTADO: Record<AcaoDaTelaDeRotina['situacao'], EstadoDoSelo> = {
  atrasada: 'danger',
  vence: 'warning',
  andamento: 'info',
  aberta: 'info',
};

function contar(acoes: readonly AcaoDaTelaDeRotina[], filtro: Filtro) {
  const total = filtro === 'todas' ? acoes.length : acoes.filter((acao) => acao.situacao === filtro).length;
  return String(total);
}

function LinhaDaAcao(props: { readonly acao: AcaoDaTelaDeRotina; readonly aoConcluir: () => void }) {
  const { acao } = props;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border py-3 first:border-t-0">
      <span className="text-sm leading-5">
        <TextoDaSituacao estado={ESTADO[acao.situacao]} palavra={acao.rotuloDaSituacao} />
      </span>
      <span className="min-w-0 flex-1 text-sm leading-5 text-foreground">
        · {acao.titulo} · {acao.responsavel} · {acao.prazo}
      </span>
      <Botao variante="texto" aria-label={`Concluir ${acao.titulo}`} onClick={props.aoConcluir}>
        Concluir
      </Botao>
    </li>
  );
}

export function ListaDeAcoes(props: {
  readonly acoes: readonly AcaoDaTelaDeRotina[];
  readonly aoConcluir: (acao: AcaoDaTelaDeRotina) => void;
}) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const { acoes } = props;
  const visiveis = filtro === 'todas' ? acoes : acoes.filter((acao) => acao.situacao === filtro);
  return (
    <>
      <FiltroPorChips
        rotulo="Situação das ações"
        valor={filtro}
        aoMudar={setFiltro}
        opcoes={[
          { valor: 'todas', rotulo: `Todas · ${contar(acoes, 'todas')}` },
          { valor: 'atrasada', rotulo: `Atrasadas · ${contar(acoes, 'atrasada')}` },
          { valor: 'vence', rotulo: `Vencem logo · ${contar(acoes, 'vence')}` },
          { valor: 'andamento', rotulo: `Em andamento · ${contar(acoes, 'andamento')}` },
          { valor: 'aberta', rotulo: `Abertas · ${contar(acoes, 'aberta')}` },
        ]}
      />
      {visiveis.length === 0 ? (
        <p className="text-sm leading-5 text-muted-foreground">Nenhuma ação nesta situação.</p>
      ) : (
        <ul aria-label="Ações" className="border border-border bg-card px-4">
          {visiveis.map((acao) => (
            <LinhaDaAcao
              key={acao.id}
              acao={acao}
              aoConcluir={() => {
                props.aoConcluir(acao);
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}
