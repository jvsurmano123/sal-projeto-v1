import { Botao, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura, Filtros, useLeitura } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { ouSemBase, SemBase } from '../componentes/SemBase.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import { topoDaLeitura } from '../componentes/topoDaLeitura.ts';
import type { RespostaDeSatisfacao, SatisfacaoDeExemplo, SatisfacaoDoConsultor } from '../tiposDosCustos.ts';

export const prancheta = 'T-306' as const;

type FiltroDasRespostas = 'todas' | 'com_comentario' | 'baixas';

const FILTROS = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'com_comentario', rotulo: 'Com comentário' },
  { valor: 'baixas', rotulo: 'Notas baixas' },
] as const;

function notaBaixa(resposta: RespostaDeSatisfacao): boolean {
  return resposta.escala === '1 a 5' ? resposta.nota <= 2 : resposta.nota <= 6;
}

function filtrarRespostas(respostas: ReadonlyArray<RespostaDeSatisfacao>, filtro: FiltroDasRespostas) {
  if (filtro === 'com_comentario') return respostas.filter(({ comentario }) => comentario !== '');
  if (filtro === 'baixas') return respostas.filter(notaBaixa);
  return respostas;
}

function NpsDoTrimestre({ exemplo }: { readonly exemplo: SatisfacaoDeExemplo }) {
  return (
    <Cartao titulo={`NPS do trimestre · "recomenda a Máxima?"`}>
      <p className="text-4xl font-semibold tabular-nums">
        {exemplo.nps === null ? <SemBase /> : `${exemplo.nps >= 0 ? '+' : ''}${String(exemplo.nps)}`}{' '}
        <span className="text-sm font-normal text-muted-foreground">
          {exemplo.respondentes} de {exemplo.donos} donos responderam
        </span>
      </p>
      <div aria-hidden="true" className="flex h-2.5">
        <span className="bg-status-ok" style={{ width: `${String(exemplo.promotores)}%` }} />
        <span className="bg-secondary" style={{ width: `${String(exemplo.neutros)}%` }} />
        <span className="bg-status-danger" style={{ width: `${String(exemplo.detratores)}%` }} />
      </div>
      <p className="flex flex-wrap gap-x-4 text-sm">
        <span>{exemplo.promotores}% promotores</span>
        <span>{exemplo.neutros}% neutros</span>
        <span>{exemplo.detratores}% detratores</span>
      </p>
    </Cartao>
  );
}

function quantasNotas(total: number | null) {
  return total === null ? 'a nota rápida ainda não é coletada' : `${String(total)} notas`;
}

function NotasRapidas({ exemplo }: { readonly exemplo: SatisfacaoDeExemplo }) {
  const itens = [
    { valor: exemplo.notaDasVisitas, texto: `visitas · ${quantasNotas(exemplo.notasDasVisitas)}`, tom: '' },
    { valor: exemplo.notaDasEntregas, texto: `entregas · ${quantasNotas(exemplo.notasDasEntregas)}`, tom: '' },
    { valor: exemplo.notasBaixas, texto: 'notas 1 ou 2', tom: 'text-status-danger' },
  ];
  return (
    <Cartao titulo="Nota rápida (1 a 5) após visita e entrega · últimos 90 dias">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {itens.map(({ valor, texto, tom }) => (
          <p key={texto} className="flex flex-col">
            <span className={`text-3xl font-semibold tabular-nums ${tom}`}>
              {ouSemBase(valor, (numero) => numero.toLocaleString('pt-BR'))}
            </span>
            <span className="text-[13px] text-muted-foreground">{texto}</span>
          </p>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Entra na nota de saúde como 4º componente, com o peso definido pela diretoria (D-643, T-608).
      </p>
    </Cartao>
  );
}

function Resposta({ resposta }: { readonly resposta: RespostaDeSatisfacao }) {
  const cor = notaBaixa(resposta) ? 'bg-status-danger-soft text-status-danger' : 'bg-status-ok-soft text-status-ok';
  return (
    <li className="flex gap-3 border-t border-border py-3">
      <span
        aria-label={`Nota ${String(resposta.nota)} na escala ${resposta.escala}`}
        className={`flex size-10 shrink-0 items-center justify-center text-lg font-semibold ${cor}`}
      >
        {resposta.nota}
      </span>
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold">{resposta.titulo}</p>
        {resposta.comentario === '' ? null : <p className="text-sm">"{resposta.comentario}"</p>}
        <p className="text-xs text-muted-foreground">
          {resposta.origem} · nota {resposta.escala}
        </p>
      </div>
    </li>
  );
}

const COLUNAS: ColunaDaTabela<SatisfacaoDoConsultor>[] = [
  { id: 'consultor', titulo: 'Consultor', tipo: 'texto', celula: (c) => c.nome },
  {
    id: 'nps',
    titulo: 'NPS',
    tipo: 'numero',
    celula: (c) =>
      c.nps === null ? (
        <span className="text-muted-foreground">{c.observacao}</span>
      ) : (
        <span
          className={c.nps < 10 ? 'font-semibold text-status-danger' : ''}
        >{`${c.nps >= 0 ? '+' : ''}${String(c.nps)}`}</span>
      ),
  },
  {
    id: 'visita',
    titulo: 'Visita',
    tipo: 'numero',
    celula: (c) => ouSemBase(c.visita, (nota) => nota.toLocaleString('pt-BR')),
  },
];

function ConteudoDaSatisfacao({ exemplo }: { readonly exemplo: SatisfacaoDeExemplo }) {
  const [filtro, setFiltro] = useState<FiltroDasRespostas>('todas');
  return (
    <>
      <p className="flex items-center gap-2 border-l-3 border-status-conflict bg-status-conflict-soft p-3 text-sm">
        <EyeOff aria-hidden="true" className="size-4 shrink-0 text-status-conflict" />
        <span>
          <strong>Não visível ao consultor.</strong> Notas e comentários só para gestor e diretoria, para o cliente
          responder com liberdade (D-642).
        </span>
      </p>
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <NpsDoTrimestre exemplo={exemplo} />
        <NotasRapidas exemplo={exemplo} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <Cartao titulo="Respostas recentes">
          <Filtros rotulo="Filtrar respostas" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
          <ul aria-label="Respostas recentes">
            {filtrarRespostas(exemplo.respostas, filtro).map((resposta) => (
              <Resposta key={resposta.id} resposta={resposta} />
            ))}
          </ul>
          {exemplo.respostas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum dono respondeu neste trimestre.</p>
          ) : null}
        </Cartao>
        <TabelaDensa
          rotulo="Satisfação por consultor"
          colunas={COLUNAS}
          linhas={exemplo.consultores}
          chaveDaLinha={({ nome }) => nome}
          busca={{ rotulo: 'Buscar consultor', textoDaLinha: ({ nome }) => nome }}
          contador={(visiveis) => `${String(visiveis.length)} consultores`}
          vazio="Nenhum consultor."
        />
      </div>
    </>
  );
}

export function TelaSatisfacao() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerSatisfacao);
  const aviso = useNadaGravado();
  const topo = topoDaLeitura(leitura.situacao, ({ trimestre }) => ` · ${trimestre}`);
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo={topo.sobretitulo}
        origem={topo.origem}
        titulo="Satisfação"
        acao={
          <Botao
            variante="secundario"
            onClick={() => {
              aviso.registrar('Exportação da satisfação pedida');
            }}
          >
            Exportar
          </Botao>
        }
      />
      <AvisoNadaGravado acao={aviso.acao} />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a satisfação…">
        {(exemplo) => <ConteudoDaSatisfacao exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
