import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura, Entrada, Escolha, Marcador, useLeitura } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { PreviaDoRelatorio } from '../componentes/PreviaDoRelatorio.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import type { RelatorioGerencialDeExemplo } from '../tiposDosCustos.ts';

export const prancheta = 'T-308' as const;

const PERIODOS = [
  { valor: 'novembro 2026', rotulo: 'novembro 2026' },
  { valor: 'outubro 2026', rotulo: 'outubro 2026' },
  { valor: 'setembro 2026', rotulo: 'setembro 2026' },
];

function Configuracao(props: {
  readonly relatorio: RelatorioGerencialDeExemplo;
  readonly secoes: ReadonlyArray<string>;
  readonly aoAlternar: (id: string) => void;
  readonly aoExportar: () => void;
}) {
  const [periodo, setPeriodo] = useState(props.relatorio.periodo);
  return (
    <Cartao>
      <Escolha
        rotulo="Período"
        valor={periodo}
        opcoes={props.relatorio.origem === 'exemplo' ? PERIODOS : [{ valor: periodo, rotulo: periodo }]}
        aoMudar={setPeriodo}
      />
      <Entrada rotulo="Região" valor={`${props.relatorio.regiao} (sua região)`} aoMudar={() => undefined} disabled />
      <fieldset className="flex flex-col gap-1">
        <legend className="pb-1 text-rotulo font-medium">Seções</legend>
        {props.relatorio.secoes.map((secao) => (
          <Marcador
            key={secao.id}
            rotulo={secao.rotulo}
            checked={props.secoes.includes(secao.id)}
            disabled={secao.exigeDiretoria === 'sim'}
            aoMudar={() => {
              props.aoAlternar(secao.id);
            }}
          />
        ))}
      </fieldset>
      <Botao variante="secundario" onClick={props.aoExportar}>
        Exportar planilha (Excel)
      </Botao>
      <p className="text-xs text-muted-foreground">Uso interno. Não aparece para clientes.</p>
    </Cartao>
  );
}

function Conteudo({ relatorio }: { readonly relatorio: RelatorioGerencialDeExemplo }) {
  const [secoes, setSecoes] = useState(() =>
    relatorio.secoes.filter(({ marcadaDeInicio }) => marcadaDeInicio === 'sim').map(({ id }) => id),
  );
  const aviso = useNadaGravado();
  return (
    <>
      <TopoDaTela
        sobretitulo="Gestão · interno da Máxima (D-187)"
        origem={relatorio.origem}
        titulo="Relatório gerencial"
        acao={
          <Botao
            onClick={() => {
              aviso.registrar('PDF do relatório pedido');
            }}
          >
            Gerar PDF
          </Botao>
        }
      />
      <AvisoNadaGravado acao={aviso.acao} />
      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <Configuracao
          relatorio={relatorio}
          secoes={secoes}
          aoAlternar={(id) => {
            setSecoes((atuais) => (atuais.includes(id) ? atuais.filter((outro) => outro !== id) : [...atuais, id]));
          }}
          aoExportar={() => {
            aviso.registrar('Planilha do relatório pedida');
          }}
        />
        <PreviaDoRelatorio relatorio={relatorio} secoes={secoes} />
      </div>
    </>
  );
}

export function TelaRelatorioGerencial() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerRelatorioGerencial);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo o relatório…">
        {(relatorio) => <Conteudo relatorio={relatorio} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
