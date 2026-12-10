import type { DadosDoCalendarioSanitarioDaTelaDePlanos } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoDaGravacao } from '../componentes/AvisoDaGravacao.tsx';
import { Indisponivel } from '../../comum';
import {
  contarAlteradas,
  useDialogoDoCalendario,
  useEdicaoDoCalendario,
  type Alvo,
} from '../componentes/edicaoDoCalendario.ts';
import { GradeSanitaria } from '../componentes/GradeSanitaria.tsx';
import { BarraDoCalendario, CelulaAberta, Dialogos, LegendaDaGrade } from '../componentes/PartesDoCalendario.tsx';
import {
  useGravacaoDoCalendario,
  type AvisoDaGravacao as Aviso,
  type GravacaoDoCalendario,
} from '../componentes/useGravacaoDoCalendario.ts';

const AVISO_INDISPONIVEL = 'Salvar e publicar o calendário sanitário ainda não grava no banco. Nada é simulado.';

export const prancheta = 'T-241' as const;

function Corpo(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly gravacao: GravacaoDoCalendario | undefined;
}) {
  const { conteudo, gravacao } = props;
  const edicao = useEdicaoDoCalendario(conteudo.categorias);
  const { categorias } = edicao;
  const { dialogo, simulado, abrir, simular } = useDialogoDoCalendario();
  const [alvo, setAlvo] = useState<Alvo>();
  const gravar = useGravacaoDoCalendario({ conteudo, categorias }, gravacao, simular);
  const abrirCelula =
    gravacao === undefined
      ? {}
      : {
          aoAbrirCelula: (categoriaId: string, mes: number) => {
            setAlvo({ categoriaId, mes });
          },
        };
  return (
    <>
      <BarraDoCalendario
        conteudo={conteudo}
        alteracoes={contarAlteradas(categorias)}
        acao={gravar.acao}
        modelo="sim"
        aoModelo={abrir('modelo')}
        aoSalvar={gravar.salvar}
        aoPublicar={abrir('publicar')}
      />
      <LegendaDaGrade aoCopiar={abrir('copiar')} />
      <GradeSanitaria
        categorias={categorias}
        epocas={conteudo.epocas}
        aoPreencher={edicao.preencher}
        aoEditar={edicao.editarTexto}
        {...abrirCelula}
      />
      {simulado === 'sim' ? <Indisponivel motivo={AVISO_INDISPONIVEL} /> : null}
      <CelulaAberta
        conteudo={conteudo}
        categorias={categorias}
        alvo={alvo}
        aoFechar={() => {
          setAlvo(undefined);
        }}
        aoAplicar={edicao.mudarCelula}
      />
      <Dialogos
        conteudo={conteudo}
        categorias={categorias}
        dialogo={dialogo}
        aoFechar={abrir('nenhum')}
        aoSimular={simular}
        aoAplicarModelo={(modelo) => edicao.aplicarModelo(modelo, conteudo.produtos)}
        aoPublicar={gravar.publicar}
        aoCopiar={edicao.copiar}
      />
    </>
  );
}

export function TelaCalendarioSanitario() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.planos.calendarioSanitario);
  const [aviso, setAviso] = useState<Aviso>();
  const gravador = paginaDoCliente.planos.gravacaoDoCalendarioSanitario;
  const real = leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real';
  const gravacao =
    real && gravador !== undefined
      ? { gravador, fazendaId: leitura.fazendaId, recarregar: leitura.tentarDeNovo, aoAvisar: setAviso }
      : undefined;
  return (
    <PaginaDaAba titulo="Calendário sanitário" leitura={leitura}>
      {(conteudo) => (
        <>
          <AvisoDaGravacao aviso={aviso} />
          <Corpo conteudo={conteudo} gravacao={gravacao} />
        </>
      )}
    </PaginaDaAba>
  );
}
