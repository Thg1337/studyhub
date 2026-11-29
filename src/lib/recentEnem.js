import { areaLabels, questionIdentity } from './enemBank.js'

const INEP_PDF = 'https://download.inep.gov.br/enem/provas_e_gabaritos'
export function recentExamFiles(year, day) {
  const booklet = day === 1 ? 1 : 7
  const suffix = `impresso_D${day}_CD${booklet}.pdf`
  return { exam: `${INEP_PDF}/${year}_PV_${suffix}`, answers: `${INEP_PDF}/${year}_GB_${suffix}` }
}

// Aplicação regular, 2º dia, caderno azul (7). Enunciados reescritos em
// linguagem própria, com os mesmos dados e a ordem do gabarito do Inep.
function math(year, questionNumber, page, topic, q, opts, answer, explain) {
  const sources = recentExamFiles(year, 2)
  return {
    id: questionIdentity({ year, index: questionNumber }),
    source: 'simulado',
    year,
    questionNumber,
    subject: 'Matemática',
    area: areaLabels.matematica,
    discipline: 'matematica',
    topic,
    adapted: true,
    sourceUrl: `${sources.exam}#page=${page}`,
    answerKeyUrl: sources.answers,
    q,
    opts,
    correct: 'ABCDE'.indexOf(answer),
    explain
  }
}

const proportion = 'Porcentagem e proporcionalidade'
const geometry = 'Geometria'
const stats = 'Probabilidade e estatística'
const functions = 'Funções'

export const recentQuestions = {
  2024: [
    math(2024, 137, 16, stats,
      'Para obter a média de quatro notas, um estudante somou todas elas. Ao usar 5 como divisor por engano, chegou a um valor que ficou um ponto abaixo da média correta. Qual era a média correta?',
      ['4', '5', '6', '19', '21'], 'B',
      'Se a soma das notas é $S$, então $S/4-S/5=1$. Assim, $S=20$ e a média é $20/4=5$.'),
    math(2024, 139, 17, functions,
      'Uma peça é montada com duas unidades de X e uma de Y. A loja I vende X por 3 reais e Y por 1 real. A loja II vende X por 2 reais e Y por 4 reais. Se todos os componentes precisam vir de uma só loja, qual decisão minimiza o custo?',
      ['Loja I, por 7 reais.', 'Loja I, por 4 reais.', 'Loja II, por 6 reais.', 'Loja I, porque tem o componente individual mais barato.', 'Loja II, porque X custa menos e é usado em dobro.'], 'A',
      'A peça custa $2\\cdot3+1=7$ na loja I e $2\\cdot2+4=8$ na loja II. A comparação deve usar o total.'),
    math(2024, 140, 17, proportion,
      'Duas pessoas resolveram 200 questões cada. Uma acertou 75% e a outra teve 30% menos acertos que a primeira. O desempenho abaixo de 50% é insatisfatório, de 50% a menos de 60% é regular, de 60% a menos de 75% é bom, de 75% a menos de 90% é muito bom e, a partir de 90%, é excelente. Quais são os conceitos das duas pessoas, nessa ordem?',
      ['Muito bom e bom', 'Muito bom e regular', 'Muito bom e insatisfatório', 'Bom e regular', 'Bom e insatisfatório'], 'B',
      'A primeira acertou $150$ questões. A segunda acertou $0{,}70\\cdot150=105$, ou $52{,}5\\%$.'),
    math(2024, 145, 18, geometry,
      'Antes de uma reforma, um campo retangular do Maracanã tinha 110 m de comprimento e 75 m de largura. As medidas passaram a 105 m e 68 m. De quantos metros quadrados foi a redução de área?',
      ['24', '35', '555', '1.110', '1.145'], 'D',
      'A área passou de $110\\cdot75=8\\,250$ para $105\\cdot68=7\\,140$ metros quadrados. A diferença é de 1.110 metros quadrados.')
  ],
  2025: [
    math(2025, 136, 16, proportion,
      'Um carro a gás natural vai rodar 30 km por dia durante os sete dias da semana. Cada metro cúbico de gás permite rodar 13 km. Como o preço do reservatório cresce com sua capacidade, qual é o menor dos modelos disponíveis, em metros cúbicos, que permite passar uma semana com apenas um abastecimento?',
      ['10', '14', '17', '21', '25'], 'C',
      'O trajeto semanal é de 210 km. O consumo de $210/13$ é de aproximadamente 16,15 metros cúbicos. O menor reservatório suficiente comporta 17.'),
    math(2025, 140, 18, proportion,
      'Uma mistura de 10 litros tem apenas dois componentes, X e Y. X corresponde a 99,95% do volume. Retira-se apenas X, até que sua participação caia para 99,90%. Quantos litros de X são retirados?',
      ['0,0050', '0,0100', '0,5000', '4,9775', '5,0000'], 'E',
      'O volume de Y permanece em $10\\cdot0{,}0005=0{,}005$ litro. Isso passa a representar $0{,}001$ do total, que fica em 5 litros. Logo, saíram 5 litros de X.'),
    math(2025, 142, 18, stats,
      'Para padronizar a velocidade de internet em dez cidades, uma empresa quer usar a mediana das velocidades atuais. Os valores, em MB/s, são 390, 380, 320, 390, 340, 380, 390, 400, 350 e 360. Qual deve ser o novo padrão?',
      ['360', '370', '380', '390', '400'], 'C',
      'Na lista ordenada, o quinto e o sexto valores são 380. A média desses dois valores é 380.'),
    math(2025, 144, 19, geometry,
      'Uma peça é feita unindo um prisma hexagonal regular reto e um tronco de pirâmide hexagonal reta. A maior base do tronco encaixa exatamente em uma base do prisma. As faces externas com mesmo formato e tamanho recebem a mesma cor, e as demais recebem cores diferentes. Quantas cores são necessárias?',
      ['9', '8', '6', '4', '3'], 'D',
      'As faces externas formam quatro grupos: retângulos do prisma, trapézios do tronco e as duas bases hexagonais restantes, de tamanhos diferentes.')
  ],
  2026: [
    math(2026, 137, 16, proportion,
      'Dois carros elétricos têm consumos diferentes em cidade e estrada. O modelo I gasta 20 MJ para andar 48 km na cidade ou 32 km na estrada. O II gasta 25 MJ para percorrer 50 km na cidade ou 45 km na estrada. Qual modelo gasta menos energia em um percurso com 1.200 km urbanos e 1.800 km rodoviários?',
      ['I, com 81,25 MJ.', 'I, com 600 MJ.', 'I, com 1.625 MJ.', 'II, com 64 MJ.', 'II, com 1.600 MJ.'], 'E',
      'O modelo I consome $20(1200/48+1800/32)=1625$ MJ. O modelo II consome $25(1200/50+1800/45)=1600$ MJ.'),
    math(2026, 139, 16, proportion,
      'Três sócios vão repartir 21.000 reais de lucro de acordo com o produto do valor investido pelo tempo de permanência. Uma pessoa aplicou 5.000 reais e saiu após 6 meses. As outras aplicaram 4.000 e 6.000 reais, respectivamente, e ficaram durante 18 meses. Quanto recebe quem saiu?',
      ['1.000,00 reais', '2.333,33 reais', '3.000,00 reais', '3.620,70 reais', '7.000,00 reais'], 'C',
      'Os pesos são 30.000, 72.000 e 108.000. A primeira pessoa tem $30000/210000=1/7$ do total, ou 3.000 reais.'),
    math(2026, 140, 17, stats,
      'As vendas mensais de um modelo de tablet nos seis primeiros meses do ano foram 44, 56, 44, 48, 62 e 52 unidades. Qual foi a mediana mensal?',
      ['44', '46', '50', '51', '52'], 'C',
      'A ordenação dá 44, 44, 48, 52, 56 e 62. A mediana é $(48+52)/2=50$.'),
    math(2026, 145, 18, functions,
      'O preço de um produto é o custo total multiplicado por $1+L$, em que $L$ é a margem aplicada sobre o custo. No ano passado, os insumos custavam 50% a mais que a fabricação. Neste ano, os insumos ficaram 30% mais baratos e a fabricação ficou 45% mais cara. Para manter o preço, o que deve acontecer com $L$?',
      ['Aumentar 15%.', 'Aumentar 7,5%.', 'Diminuir 7,5%.', 'Diminuir 15%.', 'Permanecer igual.'], 'E',
      'Se a fabricação custava $F$, os insumos custavam $1{,}5F$. Após os ajustes, a soma é $0{,}7\\cdot1{,}5F+1{,}45F=2{,}5F$, o mesmo custo total do ano anterior.'),
    math(2026, 150, 19, geometry,
      'Uma pirâmide de 10 arestas será colada a um prisma. As duas bases usadas na colagem são congruentes e ficam dentro do objeto. Quantas faces externas terá o sólido formado?',
      ['11', '13', '19', '21', '23'], 'A',
      'A pirâmide tem cinco arestas na base e cinco laterais, então tem 6 faces. O prisma pentagonal tem 7. Ao retirar as duas faces internas, ficam $6+7-2=11$.')
  ]
}
