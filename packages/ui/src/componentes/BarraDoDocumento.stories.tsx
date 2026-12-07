import type { Meta, StoryObj } from '@storybook/react-vite';

import { BarraDoDocumento } from './BarraDoDocumento';
import { Botao } from './Botao';

const nadaAFazer = () => undefined;

function BarrasBloqueadasECarregando() {
  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Publicar bloqueado</h2>
        <BarraDoDocumento
          documento="Forrageiras"
          alteracoes={4}
          versaoBase={4}
          detalheDaBase="publicada 15/07/2026"
          motivoParaNaoPublicar="Corrija 1 célula inválida para publicar"
          aoSalvar={nadaAFazer}
          aoPublicar={nadaAFazer}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Carregando</h2>
        <BarraDoDocumento
          documento="Calendário sanitário 2027"
          alteracoes={2}
          versaoBase={3}
          acaoEmAndamento="salvando"
          aoSalvar={nadaAFazer}
          aoPublicar={nadaAFazer}
        />
        <BarraDoDocumento
          documento="Metas 2027"
          alteracoes={3}
          versaoBase={7}
          acaoEmAndamento="publicando"
          aoSalvar={nadaAFazer}
          aoPublicar={nadaAFazer}
        />
      </section>
    </>
  );
}

function CatalogoDaBarra() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Barra do documento</h1>
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Rascunho</h2>
        <BarraDoDocumento
          documento="PAN 2027"
          alteracoes={6}
          versaoBase={2}
          detalheDaBase="entregue 08/11 · cab do rebanho 01/12"
          editando="você · trava ativa"
          acoes={
            <>
              <Botao variante="texto" className="text-[13px] leading-4">
                Histórico e versões
              </Botao>
              <Botao variante="secundario" className="px-3.5">
                Entregar v2
              </Botao>
            </>
          }
          aoSalvar={nadaAFazer}
          aoPublicar={nadaAFazer}
        />
        <BarraDoDocumento
          documento="Lotação · águas 2026/27"
          alteracoes={1}
          versaoBase={1}
          aoSalvar={nadaAFazer}
          aoPublicar={nadaAFazer}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Primeiro documento</h2>
        <BarraDoDocumento
          documento="PAN 2028"
          alteracoes={0}
          versaoBase={null}
          detalheDaBase="primeiro PAN da fazenda · cab do rebanho 01/12"
          aoSalvar={nadaAFazer}
          aoPublicar={nadaAFazer}
        />
      </section>
      <BarrasBloqueadasECarregando />
    </div>
  );
}

const meta = {
  title: '05 · Cliente · Visão, Rebanho e Nutrição/T-290 · Barra do documento (PAN)',
  component: CatalogoDaBarra,
} satisfies Meta<typeof CatalogoDaBarra>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
