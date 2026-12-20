import { autorizar } from '@central/dominio';
import { ChevronDown, CircleX, History, ListOrdered, Repeat, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { diaCurto } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CartaoDoCocho, CartaoProximo } from './apoio/CartaoDoCocho.tsx';
import { EstadoSemRetiro } from './apoio/EstadoSemRetiro.tsx';
import { ResumoDaRota } from './apoio/ResumoDaRota.tsx';
import { deuProblema, foiLancada, useRotaDoRetiro, type ItemDaRota } from './apoio/useRotaDoRetiro.ts';
import { EscolherRetiro } from './EscolherRetiro.tsx';
import { FormularioDeDistribuicao } from './FormularioDeDistribuicao.tsx';
import { caminhoDaParada, chaveDaParada } from './apoio/caminhoDaParada.ts';
import { useTelaGrande } from './apoio/useTelaGrande.ts';

export const prancheta = 'T-510' as const;

const ATALHO =
  'flex min-h-14 items-center gap-3 border-2 border-input bg-card px-4 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary';

type PropsDaSecao = { readonly titulo: string; readonly itens: ReadonlyArray<ItemDaRota>; readonly base: string };

function SecaoDeCochos({ titulo, itens, base }: PropsDaSecao) {
  if (itens.length === 0) return null;
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h2 className="font-body text-base leading-5 font-semibold tracking-widest uppercase">{`${titulo} · ${String(itens.length)}`}</h2>
      {itens.map((item) => (
        <CartaoDoCocho key={chaveDaParada(item.parada)} item={item} para={caminhoDaParada(base, item.parada)} />
      ))}
    </section>
  );
}

const CABECALHO_FEITOS =
  'flex min-h-12 w-full items-center gap-2 border-2 border-foreground bg-card px-3 text-left font-body text-base leading-5 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary';

function rolarAteFeitos() {
  const secao = document.getElementById('feitos-hoje');
  if (secao !== null && 'scrollIntoView' in secao) secao.scrollIntoView({ block: 'start' });
}

function SecaoFeitosHoje(props: { readonly itens: ReadonlyArray<ItemDaRota>; readonly base: string }) {
  const { itens, base } = props;
  const [abertos, setAbertos] = useState(false);
  if (itens.length === 0) return null;
  const falharam = itens.filter(deuProblema).length;
  const textoFalha = `(${String(falharam)} ${falharam === 1 ? 'falhou' : 'falharam'})`;
  return (
    <section id="feitos-hoje" aria-label="Feitos hoje" className="flex flex-col gap-2">
      <button
        type="button"
        id="botao-feitos-hoje"
        aria-expanded={abertos}
        aria-controls="feitos-hoje-conteudo"
        onClick={() => {
          setAbertos(!abertos);
          rolarAteFeitos();
        }}
        className={CABECALHO_FEITOS}
      >
        <ChevronDown aria-hidden="true" size={20} className={abertos ? 'rotate-180' : ''} />
        <span>{`Feitos hoje · ${String(itens.length)}`}</span>
        {falharam > 0 ? (
          <span className="ml-auto flex items-center gap-1 text-status-danger">
            <CircleX aria-hidden="true" size={18} strokeWidth={2} />
            {textoFalha}
          </span>
        ) : null}
      </button>
      {abertos ? (
        <div id="feitos-hoje-conteudo" className="flex flex-col gap-2">
          {itens.map((item) => (
            <CartaoDoCocho key={chaveDaParada(item.parada)} item={item} para={caminhoDaParada(base, item.parada)} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Atalho({
  icone: Icone,
  rotulo,
  para,
}: {
  readonly icone: LucideIcon;
  readonly rotulo: string;
  readonly para: string;
}) {
  return (
    <Link to={para} className={ATALHO}>
      <Icone aria-hidden="true" size={24} />
      {rotulo}
    </Link>
  );
}

function AtalhosDaDistribuicao({ base, aoTrocar }: { readonly base: string; readonly aoTrocar: () => void }) {
  const { fazendaId, perfil, retiros } = useFazendaNoCampo();
  const podeCorrigir = autorizar(perfil.usuario, { tipo: 'lancar_distribuicao_retroativa' }, { id: fazendaId }).ok;
  return (
    <nav aria-label="Outras telas da distribuição" className="flex flex-col gap-2">
      <Atalho icone={ListOrdered} rotulo="Ver a rota do dia" para={`${base}/rota`} />
      {retiros.length > 1 ? (
        <button type="button" onClick={aoTrocar} className={ATALHO}>
          <Repeat aria-hidden="true" size={24} />
          Trocar de retiro
        </button>
      ) : null}
      {podeCorrigir ? <Atalho icone={History} rotulo="Lançamento retroativo" para={`${base}/retroativo`} /> : null}
    </nav>
  );
}

const verFalhas = () => document.getElementById('botao-feitos-hoje')?.click();

function separarItens(itens: ReadonlyArray<ItemDaRota>) {
  const proxima = itens.find((item) => !foiLancada(item));
  return { proxima, restantes: itens.filter((item) => !foiLancada(item) && item !== proxima) };
}

export function TelaListaDeCochos() {
  const rota = useRotaDoRetiro();
  const base = `/campo/${useFazendaNoCampo().fazendaId}/distribuicao`;
  const telaGrande = useTelaGrande();
  const [trocando, setTrocando] = useState(false);
  if (rota.tipo === 'sem_retiro_no_perfil') {
    return (
      <TelaDoCampo titulo="Distribuição">
        <EstadoSemRetiro motivo={rota.tipo} />
      </TelaDoCampo>
    );
  }
  if (rota.tipo === 'escolher_retiro' || trocando)
    return (
      <EscolherRetiro
        aoEscolher={() => {
          setTrocando(false);
        }}
      />
    );
  const { proxima, restantes } = separarItens(rota.itens);
  return (
    <TelaDoCampo titulo="Distribuição" subtitulo={`${rota.retiroNome} · ${diaCurto(rota.dia)}`}>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4">
          {rota.itens.length === 0 ? (
            <EstadoDoCampo icone={ListOrdered} titulo="Nenhum cocho para hoje neste retiro">
              Não há cocho ligado a lote neste retiro. Fale com o consultor se isso estiver errado.
            </EstadoDoCampo>
          ) : (
            <>
              <ResumoDaRota itens={rota.itens} aoVerFalhas={verFalhas} />
              {proxima === undefined ? null : (
                <CartaoProximo item={proxima} para={caminhoDaParada(base, proxima.parada)} />
              )}
              <SecaoDeCochos titulo="A fazer" itens={restantes} base={base} />
              <SecaoFeitosHoje itens={rota.itens.filter(foiLancada)} base={base} />
            </>
          )}
          <AtalhosDaDistribuicao
            base={base}
            aoTrocar={() => {
              setTrocando(true);
            }}
          />
        </div>
        {proxima === undefined || !telaGrande ? null : (
          <div className="border-2 border-foreground bg-card p-4">
            <FormularioDeDistribuicao
              key={chaveDaParada(proxima.parada)}
              parada={proxima.parada}
              subtitulo={`${rota.retiroNome} · ${proxima.parada.cocho.nome}`}
              modo="embutido"
            />
          </div>
        )}
      </div>
    </TelaDoCampo>
  );
}
