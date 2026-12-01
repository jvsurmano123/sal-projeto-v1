# Categorias de animais e causas de morte (padrão Máxima provisório)

> Decisão D-906 (01/12/2026). O dono pediu uma lista completa criada a partir do conhecimento do setor, já que não existe lista oficial. É o **padrão Máxima ajustável** (D-048): a diretoria técnica pode editar e cada fazenda pode desligar o que não usa. Os códigos são estáveis e não mudam quando o nome muda.

## 1. Categorias de bovinos de corte

UA = unidade animal de 450 kg de peso vivo. **Com pesagem, a UA do lote vem do peso** (peso médio ÷ 450). A UA desta tabela só é usada **sem pesagem**, e nesse caso o número aparece como "≈ estimado" (D-043, D-140).

| Código | Categoria | Sexo | Idade | Peso de referência | UA de referência | Observação |
|---|---|---|---|---|---|---|
| `bezerro_mamando` | Bezerro ao pé | M | 0 a 8 meses | 90–220 kg | 0,25 | Conta com a vaca; não entra na lotação separada quando a fazenda usa "vaca com cria" |
| `bezerra_mamando` | Bezerra ao pé | F | 0 a 8 meses | 85–200 kg | 0,25 | Idem |
| `bezerro_desmamado` | Bezerro desmamado | M | 8 a 12 meses | 180–250 kg | 0,45 | |
| `bezerra_desmamada` | Bezerra desmamada | F | 8 a 12 meses | 170–230 kg | 0,45 | |
| `garrote` | Garrote | M castrado ou inteiro | 12 a 24 meses | 250–380 kg | 0,70 | |
| `tourinho` | Tourinho | M inteiro | 12 a 24 meses | 280–420 kg | 0,75 | Para fazendas que separam inteiros |
| `novilha` | Novilha | F | 12 a 24 meses | 230–330 kg | 0,65 | |
| `boi_magro` | Boi magro (recria) | M | 24 a 36 meses | 380–480 kg | 0,95 | |
| `novilha_erada` | Novilha de reposição | F | 24 a 36 meses | 320–400 kg | 0,80 | Antes da 1ª cria |
| `boi_terminacao` | Boi em terminação | M | > 30 meses | 450–600 kg | 1,15 | Pasto, semiconfinamento ou confinamento |
| `vaca_solteira` | Vaca solteira (vazia) | F | ≥ 1 parto | 400–520 kg | 1,00 | |
| `vaca_prenhe` | Vaca prenhe | F | ≥ 1 parto | 420–560 kg | 1,05 | |
| `vaca_com_cria` | Vaca com cria | F | ≥ 1 parto | 400–520 kg | 1,00 | O bezerro ao pé soma a sua própria UA |
| `primipara` | Primípara | F | 1ª cria | 380–460 kg | 0,95 | |
| `vaca_descarte` | Vaca de descarte | F | qualquer | 400–550 kg | 1,00 | Destinada a venda ou abate |
| `touro` | Touro reprodutor | M inteiro | > 24 meses | 700–1.000 kg | 1,60 | |
| `touro_descarte` | Touro de descarte | M | qualquer | 700–1.000 kg | 1,60 | |
| `rufiao` | Rufião | M | qualquer | 400–600 kg | 1,10 | Usado na detecção de cio |

**Mudança de categoria** (D-070, D-072): a sugestão pela idade usa as faixas acima; desmama é bezerro ao pé → desmamado(a); o sistema só sugere, nunca muda sozinho.

## 2. Causas de morte

Agrupadas para relatório. Toda morte tem uma causa; "Desconhecida" é aceita, e "Outra" exige texto.

| Código | Causa | Grupo |
|---|---|---|
| `tristeza_parasitaria` | Tristeza parasitária (babesiose/anaplasmose) | Doença |
| `clostridiose` | Clostridiose (carbúnculo sintomático, gangrena gasosa, enterotoxemia) | Doença |
| `botulismo` | Botulismo | Doença |
| `raiva` | Raiva | Doença |
| `pneumonia` | Pneumonia / doença respiratória | Doença |
| `diarreia` | Diarreia (curso) | Doença |
| `onfalite` | Infecção de umbigo (onfaloflebite) | Doença |
| `verminose` | Verminose | Doença |
| `miiase` | Bicheira (miíase) | Doença |
| `polioencefalomalacia` | Polioencefalomalácia | Doença |
| `outra_doenca` | Outra doença (descrever) | Doença |
| `planta_toxica` | Intoxicação por planta tóxica | Intoxicação |
| `intoxicacao_ureia` | Intoxicação por ureia ou suplemento | Intoxicação |
| `intoxicacao_outra` | Outra intoxicação (descrever) | Intoxicação |
| `timpanismo` | Timpanismo (empanzinamento) | Nutricional |
| `acidose` | Acidose | Nutricional |
| `desnutricao` | Desnutrição / caquexia | Nutricional |
| `parto_distocico` | Parto difícil (distocia) | Reprodução |
| `natimorto` | Nasceu morto / aborto | Reprodução |
| `cobra` | Picada de cobra | Acidente |
| `raio` | Raio / descarga elétrica | Acidente |
| `atolamento` | Atolamento | Acidente |
| `afogamento` | Afogamento | Acidente |
| `fratura` | Fratura ou trauma (queda, briga, manejo) | Acidente |
| `atropelamento` | Atropelamento | Acidente |
| `predador` | Ataque de predador (onça, cachorro) | Acidente |
| `desconhecida` | Causa desconhecida | Outros |
| `outra` | Outra (descrever) | Outros |

_Fora desta lista_: animal desaparecido ou furtado não é morte; vai como baixa de rebanho própria (perda), com motivo.

## Explicação para o dono
Como não há uma lista oficial, montei as categorias e causas mais usadas na pecuária de corte. A UA da tabela só vale quando o lote não tem pesagem, e aí o número aparece como "estimado". A diretoria técnica pode corrigir qualquer valor depois, e cada fazenda esconde o que não usa.
