import { Botao, TabelaDensa } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { CAMINHOS_DA_MAXIMA, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Filtros, GradeDeNumeros, Numero, useLeitura } from '../../comum';
import { AbasDaHome } from '../componentes/AbasDaHome.tsx';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { GavetaDoConsultor } from '../componentes/GavetaDoConsultor.tsx';
import { colunasDaEquipe, filtrarEquipe, totalDaEquipe, type FiltroDaEquipe } from '../componentes/colunasDaEquipe.tsx';
import { LinkDeAcaoPrincipal } from '../componentes/LinkDeAcaoPrincipal.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import type { ConsultorDaEquipe, EquipeDeExemplo } from '../tipos.ts';

export const prancheta = 'T-300' as const;

const FILTROS = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'acima', rotulo: 'Acima da capacidade' },
  { valor: 'vermelho', rotulo: 'Com cliente no vermelho' },
  { valor: 'atrasadas', rotulo: 'Visitas atrasadas' },
] as const;

function Indicadores({ equipe }: { readonly equipe: EquipeDeExemplo }) {
  const feitas = equipe.consultores.reduce((soma, { visitasFeitas }) => soma + visitasFeitas, 0);
  const contratadas = equipe.consultores.reduce((soma, { visitasContratadas }) => soma + visitasContratadas, 0);
  const emDia = equipe.consultores.reduce((soma, { entregasEmDia }) => soma + entregasEmDia, 0);
  const previstas = equipe.consultores.reduce((soma, { entregasPrevistas }) => soma + entregasPrevistas, 0);
  return (
    <GradeDeNumeros>
      <Numero
        rotulo="Visitas feitas × contratadas"
        valor={`${String(feitas)} de ${String(contratadas)}`}
        detalhe={`Atenção · ${String(equipe.visitasAtrasadas)} visitas atrasadas`}
        tom="warning"
      />
      <Numero
        rotulo="Entregas em dia"
        valor={`${String(equipe.entregasPercentual)}%`}
        detalhe={`Na meta · ${String(emDia)} de ${String(previstas)} · alvo ${String(equipe.entregasAlvo)}%`}
        tom="ok"
      />
      <Numero
        rotulo="Clientes no vermelho"
        valor={String(equipe.clientesNoVermelho)}
        detalhe={`Crítico · ${String(equipe.renovacoesEm60Dias)} com renovação em 60 dias`}
        tom="danger"
      />
      <Numero
        rotulo="Carga média da equipe"
        valor={`${String(equipe.cargaMedia)}%`}
        detalhe={`Na meta · ${String(equipe.consultoresAcimaDaCapacidade)} consultor acima de 100%`}
        tom="ok"
      />
    </GradeDeNumeros>
  );
}

function ConteudoDaEquipe({ equipe }: { readonly equipe: EquipeDeExemplo }) {
  const [filtro, setFiltro] = useState<FiltroDaEquipe>('todos');
  const [aberto, setAberto] = useState<ConsultorDaEquipe | null>(null);
  const aviso = useNadaGravado();
  const linhas = filtrarEquipe(equipe.consultores, filtro);
  return (
    <>
      <Indicadores equipe={equipe} />
      <Filtros rotulo="Filtrar consultores" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <TabelaDensa
        rotulo="Consultores da equipe"
        colunas={colunasDaEquipe(setAberto)}
        linhas={linhas}
        chaveDaLinha={({ id }) => id}
        busca={{ rotulo: 'Buscar consultor', textoDaLinha: ({ nome }) => nome }}
        contador={(visiveis) => `${String(visiveis.length)} consultores · ${String(equipe.clientes)} clientes`}
        vazio="Nenhum consultor neste filtro."
        total={(visiveis) => totalDaEquipe(visiveis)}
        acoes={
          <Botao
            variante="secundario"
            onClick={() => {
              aviso.registrar('Exportação da equipe pedida');
            }}
          >
            Exportar
          </Botao>
        }
      />
      <AvisoNadaGravado acao={aviso.acao} />
      <p className="text-[13px] leading-5 text-muted-foreground">
        Clicar no nome abre a gaveta do consultor. Horas = visitas + escritório estimado. O gestor só vê, comenta e
        aprova: não edita planos dos clientes (D-338). Gestor vê só a região dele (D-050, D-867).
      </p>
      {aberto === null ? null : (
        <GavetaDoConsultor
          consultor={aberto}
          aoFechar={() => {
            setAberto(null);
          }}
        />
      )}
    </>
  );
}

export function TelaEquipe() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerEquipe);
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo="Gestão · Centro-Oeste · novembro 2026"
        titulo="Equipe"
        acao={<LinkDeAcaoPrincipal para={CAMINHOS_DA_MAXIMA.distribuir}>Distribuir carteira</LinkDeAcaoPrincipal>}
      />
      <AbasDaHome />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a equipe…">
        {(equipe) => <ConteudoDaEquipe equipe={equipe} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
