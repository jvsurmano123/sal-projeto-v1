import type { DadosDaTabelaDePrecosDaTelaDeEstoque, PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { useState } from 'react';
import { Cartao } from '../../cliente/index.ts';
import { DialogoDeNovoPreco } from './DialogoDeNovoPreco.tsx';
import { GavetaDoHistorico } from './GavetaDoHistorico.tsx';
import { TabelaDePrecos } from './TabelaDePrecos.tsx';

export function CorpoDosPrecos(props: {
  readonly conteudo: DadosDaTabelaDePrecosDaTelaDeEstoque;
  readonly criando: 'sim' | 'nao';
  readonly aoFecharNovo: () => void;
  readonly aoSalvar: (novo: PrecoDoClienteDaTelaDeEstoque) => void;
}) {
  const { conteudo } = props;
  const [historico, setHistorico] = useState<PrecoDoClienteDaTelaDeEstoque | null>(null);
  if (conteudo.podeVerReais === 'nao') {
    return (
      <Cartao titulo="Sem permissão">
        <p className="text-sm leading-5 text-foreground">
          Preços e custos não aparecem para o seu papel. Peça ao dono, ao gerente ou ao consultor.
        </p>
      </Cartao>
    );
  }
  return (
    <>
      <TabelaDePrecos
        precos={conteudo.precos}
        hojeIso={conteudo.hojeIso}
        limiteDeIdadeEmMeses={conteudo.limiteDeIdadeEmMeses}
        aoVerHistorico={setHistorico}
      />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Preço com mais de {String(conteudo.limiteDeIdadeEmMeses)} meses fica em atenção. Mudar um preço não altera
        batidas antigas: vale a partir da data informada.
      </p>
      {historico === null ? null : (
        <GavetaDoHistorico
          preco={historico}
          aoFechar={() => {
            setHistorico(null);
          }}
        />
      )}
      {props.criando === 'sim' ? (
        <DialogoDeNovoPreco precos={conteudo.precos} aoFechar={props.aoFecharNovo} aoConfirmar={props.aoSalvar} />
      ) : null}
    </>
  );
}
