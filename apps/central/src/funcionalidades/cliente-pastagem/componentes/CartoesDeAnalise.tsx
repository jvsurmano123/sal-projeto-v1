import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { useState } from 'react';
import {
  agrupar,
  CLASSE_DA_GRAVIDADE,
  COR_DA_GRAVIDADE,
  gravidadeDoNivel,
  mediaDeInfestacao,
  PALAVRA_DA_GRAVIDADE,
  somaDeArea,
} from './agrupamentos.ts';
import { BarrasHorizontais, CartaoDeGrafico, ListaAberta, type ItemDeBarra } from './GraficosDeAnalise.tsx';

type Pastos = readonly PastoDaTelaDePastagem[];

const CORES = ['bg-chart-1', 'bg-chart-3', 'bg-chart-2', 'bg-chart-4', 'bg-chart-5'];

function ha(valor: number) {
  return valor.toLocaleString('pt-BR');
}

function linhaDoPasto(pasto: PastoDaTelaDePastagem) {
  return { chave: pasto.id, conteudo: `${pasto.nome} · ${pasto.retiro} · ${ha(pasto.areaHa)} ha` };
}

function BarrasComLista(props: {
  readonly titulo: string;
  readonly subtitulo: string;
  readonly grupos: readonly { readonly chave: string; readonly pastos: Pastos }[];
  readonly valorDoGrupo: (pastos: Pastos) => string;
  readonly className?: string;
}) {
  const [aberto, setAberto] = useState<string | undefined>();
  const grupo = props.grupos.find((item) => item.chave === aberto);
  const itens = props.grupos.map((item, indice): ItemDeBarra => ({
    chave: item.chave,
    rotulo: item.chave,
    valor: item.pastos.length,
    texto: props.valorDoGrupo(item.pastos),
    cor: CORES[indice % CORES.length] ?? 'bg-chart-5',
  }));
  return (
    <CartaoDeGrafico
      titulo={props.titulo}
      subtitulo={props.subtitulo}
      {...(props.className ? { className: props.className } : {})}
    >
      <BarrasHorizontais rotulo={props.titulo} itens={itens} aoClicar={setAberto} ativa={aberto} />
      {grupo === undefined ? null : (
        <ListaAberta
          titulo={`${grupo.chave} · ${String(grupo.pastos.length)} pastos`}
          linhas={grupo.pastos.map(linhaDoPasto)}
          aoFechar={() => {
            setAberto(undefined);
          }}
        />
      )}
    </CartaoDeGrafico>
  );
}

export function EspeciesDeGramineas({ pastos }: { readonly pastos: Pastos }) {
  return (
    <BarrasComLista
      titulo="Espécies de gramínea"
      subtitulo="Clique numa espécie para ver os pastos"
      grupos={agrupar(pastos, (pasto) => pasto.capim)}
      valorDoGrupo={(grupo) => `${String(grupo.length)} · ${ha(somaDeArea(grupo))} ha`}
      className="lg:col-span-2"
    />
  );
}

export function PerfilDeCrescimento({ pastos }: { readonly pastos: Pastos }) {
  const grupos = ['Cespitoso', 'Decumbente', 'Estolonífero', 'Não informado'].map((perfil) => ({
    chave: perfil,
    pastos: pastos.filter((pasto) => pasto.perfilDeCrescimento === perfil),
  }));
  const itens = grupos.map((grupo, indice): ItemDeBarra => ({
    chave: grupo.chave,
    rotulo: grupo.chave,
    valor: grupo.pastos.length,
    texto: String(grupo.pastos.length),
    cor: CORES[indice] ?? 'bg-chart-5',
  }));
  return (
    <CartaoDeGrafico titulo="Perfil de crescimento" subtitulo="Hábito vegetativo · nº de pastos">
      <BarrasHorizontais rotulo="Perfil de crescimento" itens={itens} />
    </CartaoDeGrafico>
  );
}

export function NivelDeInfestacao({ pastos }: { readonly pastos: Pastos }) {
  const niveis = [0, 1, 2, 3, 4, 5].map((nivel) => ({
    nivel,
    quantidade: pastos.filter((pasto) => pasto.nivelDeInfestacao === nivel).length,
  }));
  const maximo = Math.max(1, ...niveis.map((item) => item.quantidade));
  return (
    <CartaoDeGrafico titulo="Nível de infestação" subtitulo="Escala 0–5 · nº de pastos">
      <ol aria-label="Nível de infestação" className="flex h-40 items-end gap-2">
        {niveis.map((item) => (
          <li
            key={item.nivel}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs tabular-nums"
          >
            <span
              className={`block w-full ${COR_DA_GRAVIDADE[gravidadeDoNivel(item.nivel)]}`}
              style={{ height: `${String((item.quantidade / maximo) * 100)}%` }}
            />
            <span className="text-muted-foreground">
              {item.nivel} · {item.quantidade}
            </span>
          </li>
        ))}
      </ol>
    </CartaoDeGrafico>
  );
}

export function PerfilDeInvasoras({ pastos }: { readonly pastos: Pastos }) {
  return (
    <BarrasComLista
      titulo="Perfil de invasoras"
      subtitulo="Tipo predominante · clique para ver os pastos"
      grupos={agrupar(pastos, (pasto) => pasto.perfilDeInvasoras)}
      valorDoGrupo={(grupo) => String(grupo.length)}
    />
  );
}

export function DaninhasPorInfestacao({ pastos }: { readonly pastos: Pastos }) {
  const [aberto, setAberto] = useState<string | undefined>();
  const grupos = agrupar(
    pastos.filter((pasto) => pasto.perfilDeInvasoras !== 'Não informado'),
    (pasto) => pasto.perfilDeInvasoras,
  );
  const grupo = grupos.find((item) => item.chave === aberto);
  const itens = grupos.map((item): ItemDeBarra => {
    const media = mediaDeInfestacao(item.pastos);
    const gravidade = gravidadeDoNivel(media);
    return {
      chave: item.chave,
      rotulo: item.chave,
      valor: media,
      texto: `${media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de 5 · ${PALAVRA_DA_GRAVIDADE[gravidade]} · ${String(item.pastos.length)}`,
      cor: COR_DA_GRAVIDADE[gravidade],
    };
  });
  return (
    <CartaoDeGrafico titulo="Daninhas × infestação" subtitulo="Nível médio por perfil · clique para detalhar">
      <BarrasHorizontais rotulo="Daninhas × infestação" itens={itens} aoClicar={setAberto} ativa={aberto} />
      {grupo === undefined ? null : (
        <ListaAberta
          titulo={`${grupo.chave} · ${String(grupo.pastos.length)} pastos`}
          linhas={grupo.pastos.map((pasto) => {
            const gravidade = gravidadeDoNivel(pasto.nivelDeInfestacao);
            return {
              chave: pasto.id,
              conteudo: (
                <>
                  {pasto.nome} · nível {pasto.nivelDeInfestacao} ·{' '}
                  <span className={`font-semibold ${CLASSE_DA_GRAVIDADE[gravidade]}`}>
                    {PALAVRA_DA_GRAVIDADE[gravidade]}
                  </span>
                </>
              ),
            };
          })}
          aoFechar={() => {
            setAberto(undefined);
          }}
        />
      )}
    </CartaoDeGrafico>
  );
}

function ContagemClicavel(props: {
  readonly titulo: string;
  readonly subtitulo: string;
  readonly pastos: Pastos;
  readonly chave: (pasto: PastoDaTelaDePastagem) => string;
}) {
  const [aberto, setAberto] = useState<string | undefined>();
  const grupos = agrupar(props.pastos, props.chave);
  const grupo = grupos.find((item) => item.chave === aberto);
  return (
    <CartaoDeGrafico titulo={props.titulo} subtitulo={props.subtitulo}>
      <ul aria-label={props.titulo} className="flex flex-wrap gap-2">
        {grupos.map((item) => (
          <li key={item.chave}>
            <button
              type="button"
              aria-pressed={aberto === item.chave}
              onClick={() => {
                setAberto(aberto === item.chave ? undefined : item.chave);
              }}
              className="min-h-11 cursor-pointer border border-input bg-card px-3 text-sm hover:bg-secondary aria-pressed:bg-foreground aria-pressed:text-background lg:min-h-8"
            >
              {item.chave} <strong>{item.pastos.length}</strong>
            </button>
          </li>
        ))}
      </ul>
      {grupo === undefined ? null : (
        <ListaAberta
          titulo={`${grupo.chave} · ${String(grupo.pastos.length)} pastos`}
          linhas={grupo.pastos.map(linhaDoPasto)}
          aoFechar={() => {
            setAberto(undefined);
          }}
        />
      )}
    </CartaoDeGrafico>
  );
}

export function EstruturaDosPastos({ pastos }: { readonly pastos: Pastos }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <ContagemClicavel
        titulo="Fontes de água"
        subtitulo="Tipo de aguada · clique para ver os pastos"
        pastos={pastos}
        chave={(pasto) => pasto.aguada}
      />
      <ContagemClicavel
        titulo="Tipo de cerca"
        subtitulo="Estrutura de divisão"
        pastos={pastos}
        chave={(pasto) => pasto.cerca}
      />
      <ContagemClicavel
        titulo="Condição de cercas"
        subtitulo="Clique para ver os pastos"
        pastos={pastos}
        chave={(pasto) => ({ boa: '✓ Boa', regular: '▲ Regular', ruim: '✕ Ruim' })[pasto.condicaoDaCerca]}
      />
    </div>
  );
}
