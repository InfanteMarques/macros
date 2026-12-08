export interface Macros { kcal: number; p: number; c: number; f: number }

export interface Food {
  id: string;
  name: string;
  aliases: string[];
  per100: Macros;
  /** grams per household unit, e.g. { un: 55, 'c. sopa': 15 } */
  units?: Record<string, number>;
  defaultG: number;
  alcohol?: boolean;
  source?: 'base' | 'off' | 'custom';
}

// name | aliases (;) | kcal | P | C | F | default g | units (u:g,...)
// Values per 100 g (cooked where stated), from INSA (PortFIR) and USDA tables, rounded.
const RAW = `
Peito de frango grelhado|frango;peito de frango;frango grelhado|165|31|0|3.6|150|
Frango assado com pele|frango assado|215|25|0|12.5|200|
Coxa de frango assada|coxa de frango;perna de frango|209|26|0|11|120|un:120
Peito de peru grelhado|peru;peito de peru|147|30|0|2|150|
Carne picada de vaca 5%|carne picada;picado de vaca|137|21|0|5|150|
Carne picada de vaca 15%|carne picada gorda|215|19|0|15|150|
Bife de vaca grelhado|bife;bife de vaca;vaca|190|29|0|8|150|un:150
Bife do lombo|lombo de vaca;entrecosto de vaca|220|27|0|12|180|
Hambúrguer de vaca|hamburguer;hamburger|250|20|0|18.5|120|un:120
Lombo de porco grelhado|lombo de porco;porco|180|29|0|7|150|
Febras de porco|febra;febras|210|27|0|11|150|un:100
Costeleta de porco|costeleta|231|26|0|14|150|un:150
Entrecosto grelhado|entrecosto|290|24|0|21.5|150|
Bacon|bacon|420|14|1.5|40|20|fatia:10
Fiambre de peru|fiambre;fiambre de frango|105|17|2|3|30|fatia:15
Fiambre de porco|fiambre porco|120|17|1.5|5|30|fatia:15
Presunto|presunto;jamon|245|30|0|14|20|fatia:10
Chouriço|chourico|455|22|2|40|20|fatia:5
Salsicha|salsicha;salsichas|250|12|3|21|60|un:30
Alheira|alheira|250|13|17|14|130|un:130
Coelho|coelho|170|30|0|5.5|150|
Borrego|borrego;cordeiro|260|25|0|17|150|
Pato assado|pato|330|19|0|28|150|
Salmão grelhado|salmao;salmão|206|22|0|13|150|
Salmão fumado|salmao fumado|180|22|0|10|50|fatia:20
Atum ao natural (lata)|atum;atum natural;atum em agua|110|25|0|1|80|lata:80
Atum em azeite (lata)|atum azeite;atum em oleo|190|26|0|9.5|80|lata:80
Pescada cozida|pescada|90|19|0|1.3|150|
Bacalhau cozido|bacalhau|105|23|0|1|150|
Dourada grelhada|dourada|150|24|0|6|200|
Robalo grelhado|robalo|125|24|0|3|200|
Sardinha grelhada|sardinha;sardinhas|210|25|0|12|120|un:40
Sardinha em lata|sardinha lata|210|24|0|12|80|lata:80
Cavala|cavala;sarda|260|24|0|18|120|
Polvo cozido|polvo|85|18|2|1|200|
Lulas grelhadas|lula;lulas|110|19|3|2|150|
Camarão cozido|camarao;gambas|100|21|0|1.5|100|
Mexilhão|mexilhao|170|24|7|4.5|100|
Truta|truta|150|21|0|7|150|
Peixe-espada|peixe espada|115|21|0|3.5|150|
Delícias do mar|delicias do mar;surimi|100|8|15|1|60|un:15
Ovo cozido|ovo;ovos;ovo estrelado sem oleo|150|12.5|0.7|10.6|55|un:55
Ovo mexido|ovos mexidos|160|11|1.6|12|110|un:60
Clara de ovo|clara;claras|52|11|0.7|0.2|33|un:33
Omelete|omelete;omeleta|155|11|1|12|120|
Leite meio-gordo|leite;leite meio gordo|46|3.3|4.8|1.6|250|chávena:240;copo:200
Leite magro|leite desnatado|35|3.4|4.9|0.1|250|chávena:240;copo:200
Leite gordo|leite inteiro|64|3.2|4.7|3.6|250|chávena:240;copo:200
Bebida de soja|leite de soja;soja|40|3.3|2|1.8|250|copo:200
Bebida de aveia|leite de aveia|45|0.5|7|1.5|250|copo:200
Bebida de amêndoa|leite de amendoa|15|0.5|0.3|1.2|250|copo:200
Iogurte natural|iogurte;iogurte natural|65|4|5|3|120|un:120
Iogurte grego natural|iogurte grego|120|5|4|9.5|120|un:120
Iogurte grego 0%|grego 0;iogurte grego magro|60|10|4|0.2|170|un:170
Skyr natural|skyr|62|11|4|0.2|150|un:150
Iogurte proteico|iogurte proteina;pro|60|10|4|0.3|160|un:160
Iogurte magro aromatizado|iogurte de aroma;iogurte magro|45|4|6.5|0.1|125|un:125
Queijo fresco|queijo fresco|160|11|3|11.5|50|un:100
Queijo fresco magro|queijo fresco light|90|12|3.5|3.5|50|un:100
Requeijão|requeijao|160|8|4|12|50|
Queijo cottage|cottage|98|11|3.4|4.3|100|
Queijo flamengo|queijo;queijo flamengo|330|25|0|26|30|fatia:20
Queijo flamengo light|queijo light|250|30|0|14|30|fatia:20
Mozzarella|mozarella;mozzarella fresca|250|18|2|19|60|
Queijo parmesão|parmesao;parmesao ralado|420|36|3|29|10|c. sopa:5
Queijo da serra|queijo serra|370|23|1|31|30|
Queijo creme|philadelphia;queijo creme|250|6|4|24|20|c. sopa:15
Manteiga|manteiga|740|0.6|0.6|82|10|c. chá:5;c. sopa:12
Margarina|margarina;planta|540|0.2|0.5|60|10|c. chá:5
Natas|natas|300|2.4|3.4|31|30|c. sopa:15
Natas light|natas light|190|2.8|4|18|30|c. sopa:15
Whey protein|whey;proteina em po;batido de proteina;scoop|380|78|7|5|30|scoop:30
Caseína|caseina|360|80|5|2|30|scoop:30
Arroz branco cozido|arroz;arroz cozido;arroz branco|130|2.7|28|0.3|150|chávena:160
Arroz integral cozido|arroz integral|123|2.7|25.6|1|150|chávena:160
Arroz basmati cozido|basmati|121|3.5|25|0.4|150|
Arroz cru|arroz cru|360|7|79|0.6|60|
Massa cozida|massa;esparguete;macarrao;penne;fusilli|158|5.8|31|0.9|180|chávena:140
Massa integral cozida|massa integral|149|6|30|1.7|180|
Massa crua|massa crua|360|12.5|72|1.5|80|
Batata cozida|batata;batatas;batata cozida|86|1.7|20|0.1|200|un:150
Batata assada|batata assada;batata no forno|93|2.5|21|0.1|200|un:170
Batata frita|batatas fritas;fritas|312|3.4|41|15|150|
Batata frita air fryer|batata air fryer|170|3|28|5|150|
Puré de batata|pure;pure de batata|105|2|15|4.2|200|
Batata doce cozida|batata doce|90|2|21|0.1|200|un:200
Aveia|aveia;flocos de aveia;papas de aveia|380|13|60|7|40|c. sopa:10;chávena:80
Granola|granola|450|10|64|17|40|
Corn flakes|cereais;corn flakes;flocos de milho|375|7|84|0.9|30|chávena:30
Muesli|muesli|365|10|66|6|40|
Pão de trigo|pao;paozinho;carcaca;papo seco|265|8.5|51|2|50|un:50;fatia:30
Pão integral|pao integral|245|10|42|3.5|50|un:50;fatia:30
Pão de forma|pao de forma;pao forma|265|8|48|4|30|fatia:28
Pão de forma integral|pao de forma integral|250|11|41|4|30|fatia:28
Pão de centeio|pao centeio|255|8.5|48|3.3|50|fatia:30
Pão de mistura|pao mistura|260|8|51|2|50|fatia:30
Broa de milho|broa|225|5|45|2.5|60|fatia:50
Tostas|tosta;tostas integrais|400|12|72|6|10|un:8
Bolachas de arroz|bolacha de arroz;galetes de arroz|385|8|81|3|10|un:8
Tortilha de trigo|wrap;tortilha|310|8.5|51|8|60|un:60
Croissant|croissant|410|8|45|21|60|un:60
Bolo de arroz|bolo arroz|430|6|55|20|90|un:90
Pastel de nata|pastel de nata;nata|300|4.5|35|16|60|un:60
Bolacha Maria|bolacha maria;bolachas maria|430|7|76|10|6|un:6
Bolacha digestiva|digestive;bolacha digestiva|480|7|64|21|15|un:15
Cuscuz cozido|cuscuz;couscous|112|3.8|23|0.2|150|
Quinoa cozida|quinoa|120|4.4|21|1.9|150|
Bulgur cozido|bulgur|83|3|19|0.2|150|
Milho doce|milho|86|3.3|19|1.4|80|lata:140
Feijão cozido|feijao;feijao cozido|125|8|21|0.5|130|
Feijão preto cozido|feijao preto|132|8.9|23.7|0.5|130|
Grão-de-bico cozido|grao;grao de bico|140|7.5|21|2.5|130|
Lentilhas cozidas|lentilha;lentilhas|116|9|20|0.4|130|
Ervilhas cozidas|ervilha;ervilhas|80|5.4|14|0.4|80|
Favas cozidas|favas|90|7.6|13|0.4|100|
Edamame|edamame|120|11|9|5|80|
Tofu|tofu|125|13|2|7.5|100|
Seitan|seitan|120|22|5|2|100|
Hummus|humus;hummus|240|7|14|17|40|c. sopa:15
Brócolos cozidos|brocolos;brocolo;broculos|35|2.4|7|0.4|100|
Couve-flor cozida|couve flor|25|1.9|4.1|0.5|100|
Espinafres|espinafre;espinafres|23|2.9|3.6|0.4|100|
Alface|alface|15|1.4|2.9|0.2|50|
Rúcula|rucula|25|2.6|3.7|0.7|30|
Salada mista|salada|20|1.2|3.5|0.2|100|
Tomate|tomate|18|0.9|3.9|0.2|100|un:120
Tomate cherry|cherry|20|1|4|0.2|80|un:12
Pepino|pepino|15|0.7|3.6|0.1|100|
Cenoura|cenoura;cenouras|41|0.9|9.6|0.2|80|un:70
Cebola|cebola|40|1.1|9.3|0.1|50|un:110
Alho|alho|149|6.4|33|0.5|5|dente:4
Pimento|pimento;pimentos|26|1|6|0.3|80|un:150
Curgete|curgete;courgette|17|1.2|3.1|0.3|150|
Beringela|beringela|25|1|6|0.2|150|
Cogumelos|cogumelo;cogumelos;champignons|22|3.1|3.3|0.3|100|
Feijão verde cozido|feijao verde|35|1.9|7.9|0.3|100|
Couve portuguesa cozida|couve;couve galega|30|2.5|5|0.4|100|
Couve-de-bruxelas|couve de bruxelas|43|3.4|9|0.3|100|
Abóbora|abobora|26|1|6.5|0.1|150|
Espargos|espargo;espargos|20|2.2|3.9|0.1|100|
Beterraba|beterraba|43|1.6|9.6|0.2|80|
Abacate|abacate|160|2|8.5|14.7|70|un:140
Azeitonas|azeitona;azeitonas|145|1|3.8|15|20|un:4
Sopa de legumes|sopa;sopa legumes|40|1.3|6|1.2|300|prato:300
Caldo verde|caldo verde|60|2|6|3|300|prato:300
Banana|banana;bananas|89|1.1|23|0.3|120|un:120
Maçã|maca;macas|52|0.3|14|0.2|150|un:150
Pera|pera;peras|57|0.4|15|0.1|150|un:160
Laranja|laranja;laranjas|47|0.9|12|0.1|180|un:180
Tangerina|tangerina;mandarina|53|0.8|13|0.3|70|un:70
Kiwi|kiwi|61|1.1|15|0.5|75|un:75
Morangos|morango;morangos|32|0.7|7.7|0.3|150|un:12
Mirtilos|mirtilo;mirtilos|57|0.7|14|0.3|100|
Framboesas|framboesa|52|1.2|12|0.7|100|
Frutos vermelhos congelados|frutos vermelhos|45|0.9|10|0.3|100|
Uvas|uva;uvas|69|0.7|18|0.2|100|
Ananás|ananas;abacaxi|50|0.5|13|0.1|150|
Manga|manga|60|0.8|15|0.4|150|
Melancia|melancia|30|0.6|7.6|0.2|250|
Melão|melao|34|0.8|8|0.2|200|
Pêssego|pessego|39|0.9|10|0.3|150|un:150
Ameixa|ameixa|46|0.7|11|0.3|70|un:65
Cerejas|cereja;cerejas|63|1.1|16|0.2|100|
Figo|figo;figos|74|0.8|19|0.3|50|un:50
Romã|roma|83|1.7|19|1.2|100|
Tâmaras|tamara;tamaras|280|2.5|75|0.4|20|un:8
Passas|uvas passas;passas|300|3|79|0.5|30|
Limão|limao|29|1.1|9|0.3|30|
Nozes|noz;nozes|654|15|14|65|30|un:5
Amêndoas|amendoa;amendoas|580|21|22|50|30|un:1.2
Cajus|caju;cajus|553|18|30|44|30|
Amendoins|amendoim;amendoins|570|26|16|49|30|
Avelãs|avela;avelas|630|15|17|61|30|
Pistácios|pistacio;pistacios|560|20|28|45|30|
Sementes de chia|chia|490|17|42|31|15|c. sopa:12
Sementes de linhaça|linhaca|534|18|29|42|10|c. sopa:10
Sementes de abóbora|sementes abobora;pevides|560|30|11|49|20|
Manteiga de amendoim|pasta de amendoim;manteiga amendoim|600|25|16|50|16|c. sopa:16;c. chá:6
Azeite|azeite;azeite virgem|884|0|0|100|13|c. sopa:13;c. chá:4.5;fio:5
Óleo vegetal|oleo|884|0|0|100|13|c. sopa:13
Óleo de coco|oleo de coco|890|0|0|99|13|c. sopa:13
Maionese|maionese|700|1|1|76|15|c. sopa:15
Maionese light|maionese light|300|1|7|30|15|c. sopa:15
Ketchup|ketchup|110|1.2|26|0.2|15|c. sopa:15
Mostarda|mostarda|65|4|5|3.5|10|c. chá:5
Molho de soja|soja molho;molho soja|60|10|5|0|10|c. sopa:15
Molho de tomate|polpa de tomate;tomate pelado;molho tomate|35|1.5|6|0.3|100|
Pesto|pesto|450|5|5|45|20|c. sopa:15
Mel|mel|304|0.3|82|0|20|c. sopa:21;c. chá:7
Açúcar|acucar|400|0|100|0|5|c. chá:4;c. sopa:12;pacote:6
Compota|doce;compota;geleia|250|0.4|60|0.1|20|c. sopa:20
Creme de cacau|nutella;creme de avela|540|6|57|31|15|c. sopa:15
Chocolate negro 70%|chocolate negro;chocolate|580|8|33|43|20|quadrado:5
Chocolate de leite|chocolate de leite|540|7|57|31|20|quadrado:5
Cacau em pó|cacau|230|20|12|13|5|c. chá:5
Barra proteica|barra de proteina;barrita proteica|370|33|35|12|60|un:60
Barra de cereais|barrita;barra cereais|400|6|70|11|25|un:25
Gelado|gelado|210|3.5|24|11|100|bola:60
Gelado proteico|gelado proteina|90|8|12|2|100|
Café|cafe;cafe expresso;bica;cimbalino|2|0.1|0|0|30|un:30
Café com leite|galao;meia de leite;cafe com leite|35|2|3.5|1.3|250|un:250
Cappuccino|capuccino|45|2.5|4.5|2|200|un:200
Chá sem açúcar|cha|1|0|0.2|0|250|chávena:250
Sumo de laranja natural|sumo laranja;sumo natural|45|0.7|10|0.2|200|copo:200
Sumo de fruta|sumo;nectar|50|0.3|12|0.1|200|copo:200
Refrigerante|coca cola;refrigerante;sumol;ice tea|42|0|10.6|0|330|lata:330
Refrigerante zero|coca cola zero;zero;coca zero|0.5|0|0|0|330|lata:330
Bebida isotónica|isotonica;aquarius;powerade|25|0|6|0|500|garrafa:500
Água|agua|0|0|0|0|250|copo:250
Cerveja|cerveja;imperial;fino|43|0.5|3.6|0|330|imperial:200;lata:330;garrafa:330|alc
Cerveja sem álcool|cerveja sem alcool|25|0.3|5.5|0|330|lata:330
Vinho tinto|vinho;vinho tinto;copo de vinho|85|0.1|2.6|0|150|copo:150|alc
Vinho branco|vinho branco|82|0.1|2.6|0|150|copo:150|alc
Vinho do Porto|porto|160|0.2|14|0|60|calice:60|alc
Gin tónico|gin;gin tonico|90|0|8|0|250|copo:250|alc
Whisky|whisky|250|0|0|0|40|dose:40|alc
Pizza margherita|pizza|250|11|31|9|300|fatia:110
Pizza de fiambre|pizza fiambre|255|12|31|9.5|300|fatia:110
Lasanha|lasanha;lasagna|160|9|14|7.5|300|
Esparguete à bolonhesa|bolonhesa;esparguete bolonhesa|150|8|18|5|350|
Bacalhau à Brás|bacalhau a bras|190|11|9|12|300|
Bacalhau com natas|bacalhau natas|180|10|10|11|300|
Francesinha|francesinha|260|15|14|16|500|un:500
Bitoque|bitoque|190|15|9|10.5|450|prato:450
Frango de churrasco|frango churrasco;frango piri piri|210|25|0|12|250|
Arroz de pato|arroz pato|200|10|20|8.5|300|
Arroz de marisco|arroz marisco|120|7|16|3|350|
Arroz de frango|arroz frango;arroz de cabidela|160|9|20|5|350|
Feijoada|feijoada|170|10|12|9|350|
Cozido à portuguesa|cozido|210|15|10|12|450|
Caldeirada de peixe|caldeirada|110|11|8|4|400|
Empadão|empadao|140|7|14|6|300|
Bifana|bifana|260|15|28|9.5|160|un:160
Prego no pão|prego|250|16|27|8.5|180|un:180
Tosta mista|tosta mista;tosta|265|13|28|11|140|un:140
Sandes de fiambre|sandes;sandwich;sanduiche|240|11|33|6.5|120|un:120
Hambúrguer completo|big mac;hamburguer completo;burger|250|13|24|11|220|un:220
Kebab|kebab;doner|215|12|19|10|350|un:350
Sushi (misto)|sushi;sashimi;maki|150|6|28|1.5|200|peca:30
Nuggets de frango|nuggets|280|15|17|17|120|un:18
Panados de frango|panado;panados|230|17|14|12|150|un:75
Rissóis|rissol;rissois|300|8|25|19|50|un:50
Croquetes|croquete|280|10|20|18|40|un:40
Bolinhos de bacalhau|pastel de bacalhau;bolinho bacalhau|230|11|17|13|40|un:40
Salada de atum|salada atum|130|12|6|6.5|250|
Salada de frango|salada frango|120|13|5|5.5|300|
Wrap de frango|wrap frango|210|12|23|7.5|220|un:220
Ovos com bacon|ovos bacon|250|16|1|20|150|
Panquecas|panqueca;panquecas;crepe|225|6|28|10|100|un:50
Panquecas proteicas|panqueca proteica|180|15|20|4.5|120|un:60
Papas de aveia com leite|papas de aveia;porridge|110|4.5|16|3|250|
Overnight oats|overnight;oats|130|6|18|4|250|
Arroz doce|arroz doce|150|3.5|25|4|150|
Mousse de chocolate|mousse|240|5|25|13|100|
Bolo de chocolate|bolo;bolo chocolate|380|5|50|18|80|fatia:80
Tarte de maçã|tarte|240|2.5|34|11|120|fatia:120
Pipocas|pipoca;pipocas|380|12|78|4.5|30|
Batatas fritas de pacote|chips;batatas de pacote|536|7|53|34|30|pacote:45
Tremoços|tremoco;tremocos|120|16|9|3|50|
Ovo de codorniz|codorniz|158|13|0.4|11|30|un:10
Gelatina zero|gelatina|10|1.5|0.5|0|125|un:125
`;

const ALC = new Set<string>();
function slug(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export const FOODS: Food[] = RAW.trim().split('\n').map((line) => {
  const [name, aliases, kcal, p, c, f, def, units, alc] = line.split('|');
  const u: Record<string, number> = {};
  if (units) for (const kv of units.split(';')) { const [k, v] = kv.split(':'); u[k] = Number(v); }
  const food: Food = {
    id: slug(name),
    name,
    aliases: aliases ? aliases.split(';') : [],
    per100: { kcal: Number(kcal), p: Number(p), c: Number(c), f: Number(f) },
    defaultG: Number(def),
    source: 'base',
  };
  if (Object.keys(u).length) food.units = u;
  if (alc === 'alc') { food.alcohol = true; ALC.add(food.id); }
  return food;
});
