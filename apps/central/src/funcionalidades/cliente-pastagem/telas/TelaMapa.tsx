import type { DadosDoMapaDaTelaDePastagem } from '@central/aplicacao';
import { Plus, Upload } from 'lucide-react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { LinkDeAcao } from '../componentes/LinkDeAcao.tsx';
import { MapaDeTiles } from '../componentes/MapaDeTiles.tsx';

export const prancheta = 'T-230' as const;

function resumo(conteudo: DadosDoMapaDaTelaDePastagem) {
  const area = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  const efetiva = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  const ha = (valor: number) => valor.toLocaleString('pt-BR');
  return `Pastagem · ${String(conteudo.pastos.length)} pastos · ${ha(area)} ha · ${ha(efetiva)} ha efetivos`;
}

function AcoesDoMapa({ fazendaId }: { readonly fazendaId: string }) {
  return (
    <>
      <LinkDeAcao tipo="secundario" icone={Upload} para={enderecoDaFazenda(fazendaId, 'importar-pastos')}>
        Importar KML/KMZ
      </LinkDeAcao>
      <LinkDeAcao tipo="secundario" icone={Plus} para={enderecoDaFazenda(fazendaId, 'estrutura')}>
        Novo pasto
      </LinkDeAcao>
    </>
  );
}

function PainelDosPastos(props: { readonly conteudo: DadosDoMapaDaTelaDePastagem; readonly fazendaId: string }) {
  const { conteudo } = props;
  const area = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  const efetiva = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  const retiros = new Set(conteudo.pastos.map((pasto) => pasto.retiro)).size;
  return (
    <aside aria-label="Pastos cadastrados" className="flex flex-col gap-4 border border-border bg-card p-4">
      <div>
        <h3 className="font-semibold text-foreground">Pastos cadastrados</h3>
        <p className="text-sm leading-5 text-muted-foreground">
          Os pastos vêm do cadastro. Ainda não há geometria para desenhar no mapa.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Pastos</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{conteudo.pastos.length}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Retiros</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{retiros}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Área oficial</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{area.toLocaleString('pt-BR')} ha</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Área efetiva</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{efetiva.toLocaleString('pt-BR')} ha</dd>
        </div>
      </dl>
      {conteudo.pastos.some((pasto) => pasto.poligono.length >= 3) ? null : (
        <p className="border border-dashed border-muted-foreground bg-status-estimated-soft px-3 py-2 text-sm leading-5 text-foreground">
          Sem área desenhada: os pastos ainda não têm geometria. Importe KML ou GeoJSON na estrutura.
        </p>
      )}
      <LinkDeAcao tipo="secundario" para={enderecoDaFazenda(props.fazendaId, 'estrutura')}>
        Abrir cadastro de pastos
      </LinkDeAcao>
    </aside>
  );
}

function Corpo(props: { readonly conteudo: DadosDoMapaDaTelaDePastagem; readonly fazendaId: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-label="Mapa base" className="flex flex-col gap-3 border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-foreground">Mapa base</h3>
          <span className="text-xs text-muted-foreground">© OpenStreetMap contributors</span>
        </div>
        <MapaDeTiles mapa={props.conteudo.mapaBase} pastos={props.conteudo.pastos} />
      </section>
      <PainelDosPastos conteudo={props.conteudo} fazendaId={props.fazendaId} />
    </div>
  );
}

export function TelaMapa() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.mapa);
  const pronta = leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo : undefined;
  return (
    <PaginaDaAba
      {...(pronta ? { sobretitulo: resumo(pronta), descricao: `${pronta.dadosDe} · ${pronta.avaliacoesDe}` } : {})}
      titulo="Mapa e pastos"
      leitura={leitura}
      acoes={<AcoesDoMapa fazendaId={leitura.fazendaId} />}
    >
      {(conteudo) => <Corpo conteudo={conteudo} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
