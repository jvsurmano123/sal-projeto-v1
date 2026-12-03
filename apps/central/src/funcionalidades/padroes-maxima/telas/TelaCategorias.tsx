import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { ModalDePublicacao } from '../componentes/ModalDePublicacao.tsx';
import { PainelDeVersoes } from '../componentes/PainelDeVersoes.tsx';
import {
  consumoInvalido,
  contarAlteracoes,
  TabelaDeCategorias,
  type EdicaoDaCategoria,
} from '../componentes/TabelaDeCategorias.tsx';
import type { CategoriaAnimal, CategoriasDeExemplo } from '../tipos.ts';

export const prancheta = 'T-601' as const;

function aplicar(categorias: ReadonlyArray<CategoriaAnimal>, edicao: EdicaoDaCategoria): CategoriaAnimal[] {
  return categorias.map((c) => (c.id === edicao.id ? { ...c, [edicao.campo]: edicao.valor } : c));
}

function Editor({ exemplo }: { readonly exemplo: CategoriasDeExemplo }) {
  const [categorias, setCategorias] = useState(exemplo.categorias);
  const [modal, setModal] = useState<'fechado' | 'aberto'>('fechado');
  const aviso = useNadaGravado();
  const invalidas = categorias
    .filter((c) => consumoInvalido(c, exemplo.consumoMaximoPercentualDoPv))
    .map((c) => `${c.nome} · consumo % PV`);
  const versao = exemplo.documento.versaoPublicada + 1;
  return (
    <CorpoDoPadrao
      codigo="T-601"
      titulo="Categorias animais"
      documento={exemplo.documento}
      alteracoes={contarAlteracoes(categorias)}
      {...(invalidas.length > 0 ? { motivoParaNaoPublicar: `${String(invalidas.length)} célula inválida` } : {})}
      aoPublicar={() => {
        setModal('aberto');
      }}
    >
      {(modo) => (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <TabelaDeCategorias
              categorias={categorias}
              maximo={exemplo.consumoMaximoPercentualDoPv}
              modo={modo}
              aoEditar={(edicao) => {
                setCategorias((atuais) => aplicar(atuais, edicao));
              }}
            />
            <PainelDeVersoes versoes={exemplo.versoes} />
          </div>
          <p className="text-[13px] leading-5 text-muted-foreground">
            • alterado no rascunho · contorno vermelho = inválido (não deixa publicar). Peso ≈ = referência para lote
            sem pesagem (D-140). 1 UA = 450 kg de peso vivo.
          </p>
          <AvisoNadaGravado acao={aviso.acao} />
          {modal === 'aberto' ? (
            <ModalDePublicacao
              exemplo={exemplo}
              versao={versao}
              invalidas={invalidas}
              aoFechar={() => {
                setModal('fechado');
              }}
              aoPublicar={() => {
                setModal('fechado');
                aviso.registrar(`Publicação da v${String(versao)} pedida`);
              }}
            />
          ) : null}
        </>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaCategorias() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.padroes.lerCategorias);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo as categorias…">
        {(exemplo) => <Editor exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
