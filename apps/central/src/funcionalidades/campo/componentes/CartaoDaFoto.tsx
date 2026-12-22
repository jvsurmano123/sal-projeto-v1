import { fotoComErroDefinitivo, type FotoNoAparelho } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleX, TriangleAlert, Users } from 'lucide-react';
import { useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';
import { FicarSemAFoto } from './FicarSemAFoto.tsx';
import { quemLancou } from './FaixaDeOutrasPessoas.tsx';
import { procurarLocalizacao, SEM_LOCALIZACAO } from './localizacaoDoAparelho.ts';
import { useCapturaDeFoto } from './useCapturaDeFoto.tsx';

type FotoComProblema = { readonly titulo: string; readonly texto: string; readonly icone: typeof Users };

const PERIGO = 'border-status-danger';
const ATENCAO = 'border-status-warning';

function problemaDaFoto({ caso, foto, item }: FotoNoAparelho): FotoComProblema {
  if (caso === 'sem_lancamento')
    return {
      titulo: 'Esta foto ficou sem lançamento',
      texto: 'Ela continua guardada neste aparelho, mas não vai ser enviada.',
      icone: TriangleAlert,
    };
  const nome = quemLancou(item?.autorNome ?? null);
  if (caso === 'de_outra_pessoa' && !fotoComErroDefinitivo(foto))
    return {
      titulo: `Esta foto só sobe com a conta de ${nome}`,
      texto: `Continua guardada aqui. Com internet, peça para ${nome} entrar neste aparelho.`,
      icone: Users,
    };
  const defeito = foto.erro?.codigo === 'foto_grande_demais' ? 'ficou grande demais' : 'está com defeito';
  return {
    titulo: 'Esta foto não pode ser enviada',
    texto:
      caso === 'de_outra_pessoa'
        ? `O arquivo ${defeito}. Com internet, ${nome} precisa entrar neste aparelho e tirar outra foto.`
        : `O arquivo ${defeito}. Tire outra foto para este lançamento.`,
    icone: CircleX,
  };
}

function TirarOutraFoto({ foto, aoTrocar }: Pick<FotoNoAparelho, 'foto'> & { readonly aoTrocar: () => void }) {
  const { trocarFotoNoCampo, completarLocalizacaoDaFoto } = useCasosDoCampo();
  const [falhou, setFalhou] = useState(false);
  const trocar = async (jpegBase64: string) => {
    setFalhou(false);
    const busca = procurarLocalizacao();
    const trocada = await trocarFotoNoCampo({ foto, jpegBase64, ...SEM_LOCALIZACAO }).catch(() => null);
    if (trocada?.ok !== true) {
      setFalhou(true);
      return;
    }
    aoTrocar();
    const chegou = await busca.chegada;
    if (chegou.latitude !== null) await completarLocalizacaoDaFoto(trocada.valor.id, chegou).catch(() => undefined);
  };
  const { abrirCamera, entrada, erro } = useCapturaDeFoto((jpegBase64) => void trocar(jpegBase64));
  const mensagem = falhou ? 'Não foi possível guardar a foto. Tente de novo.' : erro;
  return (
    <>
      <button
        type="button"
        onClick={abrirCamera}
        className="flex min-h-14 w-full items-center justify-center bg-primary px-4 text-base font-semibold text-primary-foreground focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground active:bg-success"
      >
        Tirar outra foto
      </button>
      {entrada}
      {mensagem === null ? null : (
        <p role="alert" className="text-base leading-5 text-destructive">
          {mensagem}
        </p>
      )}
    </>
  );
}

export function CartaoDaFoto({
  noAparelho,
  aoTrocar,
  aoFicarSem,
}: {
  readonly noAparelho: FotoNoAparelho;
  readonly aoTrocar: () => void;
  readonly aoFicarSem: () => void;
}) {
  const { campo } = useFazendaNoCampo();
  const { titulo, texto, icone: Icone } = problemaDaFoto(noAparelho);
  const { caso, foto, item } = noAparelho;
  const legenda =
    item === null || caso === 'sem_lancamento'
      ? null
      : `Foto de ${descricaoDoLancamento(campo.foto, item.lancamento).titulo}`;
  const definitivo = caso !== 'sem_lancamento' && fotoComErroDefinitivo(foto);
  return (
    <li className={cn('flex flex-col gap-3 border-2 bg-card p-4 wrap-anywhere', definitivo ? PERIGO : ATENCAO)}>
      <div className="flex items-start gap-3">
        <img
          alt={legenda ?? 'Foto sem lançamento'}
          src={`data:image/jpeg;base64,${foto.jpegBase64}`}
          className="size-14 shrink-0 border border-border object-cover"
        />
        <div className="flex min-w-0 flex-col gap-1 text-base leading-5.5">
          <p
            className={cn(
              'flex items-start gap-2 font-semibold',
              definitivo ? 'text-status-danger' : 'text-status-warning',
            )}
          >
            <Icone aria-hidden="true" size={20} className="shrink-0" />
            <span className="min-w-0">{titulo}</span>
          </p>
          {legenda === null ? null : <p className="font-semibold">{legenda}</p>}
          <p>{texto}</p>
        </div>
      </div>
      {caso === 'arquivo_recusado' ? <TirarOutraFoto foto={foto} aoTrocar={aoTrocar} /> : null}
      <FicarSemAFoto noAparelho={noAparelho} aoFicarSem={aoFicarSem} />
    </li>
  );
}
