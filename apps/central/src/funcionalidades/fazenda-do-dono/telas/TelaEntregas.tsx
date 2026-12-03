import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Filtros } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { EntregaRecebida, TipoDeEntrega } from '../tipos.ts';

export const prancheta = 'T-401' as const;

type Filtro = 'todas' | TipoDeEntrega;

const FILTROS: ReadonlyArray<{ readonly valor: Filtro; readonly rotulo: string }> = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'PAN', rotulo: 'PAN' },
  { valor: 'Fechamento', rotulo: 'Fechamentos' },
  { valor: 'Relatório', rotulo: 'Relatórios' },
  { valor: 'Retrospectiva', rotulo: 'Retrospectivas' },
];

function NotaRapida(props: { readonly titulo: string; readonly aoNotar: (nota: number) => void }) {
  return (
    <div role="group" aria-label={`Nota rápida de ${props.titulo}`} className="flex items-center gap-2 text-[13px]">
      Nota rápida
      {[1, 2, 3, 4, 5].map((nota) => (
        <button
          key={nota}
          type="button"
          aria-label={`Nota ${String(nota)} de 5 para ${props.titulo}`}
          onClick={() => {
            props.aoNotar(nota);
          }}
          className="size-11 border border-input bg-card text-sm font-medium hover:bg-secondary md:size-8"
        >
          {nota}
        </button>
      ))}
    </div>
  );
}

function CartaoDaEntrega(props: {
  readonly entrega: EntregaRecebida;
  readonly lida: 'sim' | 'nao';
  readonly aoAbrir: () => void;
  readonly avisar: (mensagem: string) => void;
}) {
  const { entrega } = props;
  const { age } = usePermissoes();
  return (
    <Cartao
      titulo={entrega.titulo}
      acao={
        props.lida === 'nao' ? (
          <SeloDeStatus estado="info" palavra="Nova" />
        ) : (
          <SeloDeStatus estado="offline" palavra="Lida" />
        )
      }
    >
      <p className="text-[13px] text-muted-foreground">
        {entrega.tipo} · entregue {entrega.entregueEm} · v{entrega.versao} vigente
      </p>
      <p className="text-sm">{entrega.comentario}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Botao variante="secundario" aria-label={`Abrir ${entrega.titulo}`} onClick={props.aoAbrir}>
          Abrir
        </Botao>
        <Botao
          variante="texto"
          onClick={() => {
            props.avisar('O PDF não foi gerado.');
          }}
        >
          Baixar PDF
        </Botao>
        {age ? (
          <NotaRapida
            titulo={entrega.titulo}
            aoNotar={() => {
              props.avisar('A nota não foi enviada.');
            }}
          />
        ) : null}
      </div>
    </Cartao>
  );
}

function CorpoDasEntregas({ entregas }: { readonly entregas: ReadonlyArray<EntregaRecebida> }) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [abertas, setAbertas] = useState<ReadonlyArray<string>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const visiveis = entregas.filter((entrega) => filtro === 'todas' || entrega.tipo === filtro);
  return (
    <>
      <Filtros rotulo="Tipo de entrega" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <AvisoDeExemplo mensagem={aviso} />
      {visiveis.map((entrega) => (
        <CartaoDaEntrega
          key={entrega.id}
          entrega={entrega}
          lida={entrega.nova === 'nao' || abertas.includes(entrega.id) ? 'sim' : 'nao'}
          avisar={setAviso}
          aoAbrir={() => {
            setAbertas((atual) => [...atual, entrega.id]);
            setAviso('A leitura não foi registrada.');
          }}
        />
      ))}
    </>
  );
}

export function TelaEntregas() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerEntregas}
      area="Acompanhamento"
      titulo="Entregas"
      descricao="PAN, fechamentos, relatórios e retrospectivas que a consultora entregou."
    >
      {(entregas) => <CorpoDasEntregas entregas={entregas} />}
    </TelaDaFazenda>
  );
}
