import type { VisitaDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, TabelaDeLeitura, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';

export const prancheta = 'T-260' as const;

function TextoDoRelatorio({ visita }: { readonly visita: VisitaDaTelaDeRotina }) {
  const { situacao, texto } = visita.relatorio;
  if (situacao === 'rascunho') return <span className="font-semibold text-foreground">{texto}</span>;
  return <span className="text-status-info">{texto}</span>;
}

export function TelaVisitas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.visitas);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-260"
      titulo="Visitas e relatórios"
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setAbrindo('sim');
          }}
        >
          + Nova visita
        </Botao>
      }
    >
      {(dados) => (
        <>
          <TabelaDeLeitura
            rotulo="Visitas"
            chaveDaLinha={(visita) => visita.id}
            vazio="Nenhuma visita registrada."
            linhas={dados.visitas}
            colunas={[
              { id: 'data', titulo: 'Data', tipo: 'texto', celula: (visita) => visita.data },
              { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (visita) => visita.tipo },
              { id: 'quem', titulo: 'Quem', tipo: 'texto', celula: (visita) => visita.quem },
              { id: 'relatorio', titulo: 'Relatório', tipo: 'texto', celula: (visita) => <TextoDoRelatorio visita={visita} /> },
              {
                id: 'resultado',
                titulo: 'Resultado',
                tipo: 'texto',
                celula: (visita) => <span className="text-muted-foreground">{visita.resultado ?? '—'}</span>,
              },
            ]}
          />
          {abrindo === 'sim' ? (
            <DialogoComMotivo
              titulo="Nova visita"
              rotuloDoCampo="Assunto da visita"
              textoDoBotao="Agendar visita"
              exigeMotivo="sim"
              mensagemDaFalta="Informe o assunto"
              aoFechar={() => {
                setAbrindo('nao');
              }}
              aoConfirmar={() => {
                simular();
                setAbrindo('nao');
              }}
            />
          ) : null}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
