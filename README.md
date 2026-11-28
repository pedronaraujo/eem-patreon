# Land of Eem — Conteúdo do Patreon (PT-BR)

Módulo de Foundry VTT (v14) para o sistema **Land of Eem (Unofficial)** 2.2+. Uso privado da mesa: o material vem do Patreon de Land of Eem e do Livro Básico em português, comprados pelo grupo. Não distribua.

## O que tem

- **Classes**: Witch, Wizard, Unicorn e Tycoon (Patreon) e as 6 do Livro Básico (Bard, Knight-Errant, Gnome, Rascal, Dungeoneer, Loyal Chum), com todos os Benefícios e as Habilidades dos Níveis 1 a 10.
- **Povos**: 30 povos novos do Patreon e os 16 do Livro Básico, com Benefícios e Peculiaridades. Unicorn e Gnome são Classe e Povo ao mesmo tempo.
- **Terras Natais**: as 8 do Livro Básico, Grimly Wood, Shrym e Thalatos.
- **Profissões**: as 56 Profissões (168 Habilidades), com as regras.
- **Tabelas**: Bênçãos, Receitas Alquímicas, palavras rúnicas do Wizard e as tabelas de História (Biografia, Ideais, Defeitos, Missão Pessoal, Relacionamentos) de cada Classe.
- **Diários** de cada Classe, dos Povos, das Terras Natais e das Profissões.

Os nomes (classes, povos, habilidades, lugares, criaturas) ficam no original em inglês. As regras usam os termos do Livro Básico em português.

## Ferramentas

- **Criação de Personagem**: botão com a varinha no cabeçalho da ficha. Passo a passo: Classe, Povo (bônus, penalidade, Benefícios e Peculiaridade), Atributos (+2/+1/0/–1 e os ajustes de Perícia), Terra Natal (2 Proficiências, equipamento e 2 itens Mundanos aleatórios), Benefícios da Classe (com a troca por Profissão), História (rolar ou escolher) e Resumo.
- **Subir de Nível**: botão com a seta no cabeçalho da ficha. Desconta o XP, traz as duas Habilidades do novo Nível (uma pode virar Profissão) e pede qual Habilidade Aprimorar. As que não estão Aprimoradas saem da ficha. No Nível 10, compra Habilidades extras por 40 XP.
- **Usar**: cada Habilidade, Benefício e Profissão com automação ganha o botão **Usar** e marcadores de uso na ficha. O cartão no chat rola o Teste (com Vantagem, Desvantagem ou Perícia Superior), mostra o resultado e traz botões para rolar cura e Pavor, aplicar nos alvos, pôr ou curar Condições, aplicar efeitos temporários e rolar nas tabelas. Usos "Uma vez por sessão" esgotados podem ser repetidos gastando 1 Ponto de Missão.
- **Ferramentas do Mestre**: botão do chapéu de mago na barra de tokens (ou a macro). Inicia uma nova sessão (zera os usos e lista as habilidades de início de sessão) e rola Bênçãos, Receitas Alquímicas, Feitiços, Maldições, Mutações, itens Mundanos, PNJs e o Intruso Errante. Feitiços, Maldições e Mutações vêm do Bestiário PT-BR, se estiver no mundo.
- Usos de Combate voltam ao começar e ao terminar um Combate. Efeitos temporários de Combate somem no fim.

## Instalação

1. No Foundry, em **Add-on Modules → Install Module**, cole no campo **Manifest URL**:
   `https://raw.githubusercontent.com/pedronaraujo/eem-patreon/main/module.json`
2. Ative o módulo no mundo.
3. Depois de instalar, o repositório pode voltar a ser privado.

## Para desenvolver

```
python3 tools/build.py              # dados/**.yaml → packs/_source e data/criacao.json
cd tools && npm install && cd ..
node tools/compile-packs.mjs        # packs/_source → packs (LevelDB)
python3 tools/extrair_arte.py <pasta-dos-pdfs>   # arte das classes e povos
```

Os textos ficam em `dados/` (YAML). Cada item tem um bloco `auto` que descreve a automação (uso, teste, rolagens, condições, efeitos, tabelas). Itens sem `auto` recebem uma automação inferida do texto.
