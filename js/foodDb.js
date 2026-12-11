/**
 * Patikima maistinių medžiagų duomenų bazė (100 g produkto)
 * Pagrįsta USDA FoodData Central ir Lietuvos SAM mitybos duomenimis.
 * Naudojama „Kitas maistas“ analizei, AI rezultatų tikslinimui ir porcijų perskaičiavimui.
 */

window.FoodNutritionDB = (function () {
    'use strict';

    // Visos vertės nurodytos 100 g (arba 100 ml skysčiams)
    const PRODUCTS_PER_100G = [
        // Mėsa ir paukštiena
        { name: 'Vištienos krūtinėlė (kepta / virta)', aliases: ['vištienos krūtinėlė', 'vištienos krūtinėlės', 'vištienos filė', 'vištiena', 'vistienos krutinele', 'vistiena'], defaultGrams: 150, kcal: 165, protein: 31.0, carbs: 0.0, fat: 3.6, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Vištienos šlaunelės (be odos)', aliases: ['vištienos šlaunelė', 'vištienos šlaunelių', 'slaunele'], defaultGrams: 150, kcal: 179, protein: 24.8, carbs: 0.0, fat: 8.2, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Kalakutienos filė', aliases: ['kalakutiena', 'kalakutienos', 'kalakutienos filė', 'kalakutienos krūtinėlė'], defaultGrams: 150, kcal: 147, protein: 29.9, carbs: 0.0, fat: 2.1, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Kiaulienos nugarinė (liesa)', aliases: ['kiauliena', 'kiaulienos', 'kiaulienos nugarinė', 'kiaulienos kepsnys'], defaultGrams: 150, kcal: 195, protein: 27.3, carbs: 0.0, fat: 8.8, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Jautiena (liesa, troškinta)', aliases: ['jautiena', 'jautienos', 'jautienos kepsnys', 'jautienos filė'], defaultGrams: 150, kcal: 215, protein: 26.5, carbs: 0.0, fat: 11.5, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Kiaulienos kotletas', aliases: ['kotletas', 'kotletai', 'mėsos kotletas', 'kiaulienos kotletas'], defaultGrams: 120, kcal: 245, protein: 16.5, carbs: 8.5, fat: 16.0, fiber: 0.5, sugar: 0.8, category: 'baltymai' },
        { name: 'Pieniškos dešrelės', aliases: ['dešrelės', 'dešrelė', 'pieniškos dešrelės', 'desreles'], defaultGrams: 100, kcal: 260, protein: 12.0, carbs: 3.0, fat: 22.0, fiber: 0.0, sugar: 1.0, category: 'baltymai' },
        { name: 'Kumpis (virtas / rūkytas)', aliases: ['kumpis', 'kumpio', 'virtas kumpis'], defaultGrams: 50, kcal: 145, protein: 19.5, carbs: 1.5, fat: 6.5, fiber: 0.0, sugar: 1.0, category: 'baltymai' },

        // Žuvis ir jūros gėrybės
        { name: 'Lašiša (kepta / garuose)', aliases: ['lašiša', 'lašišos', 'lasisa'], defaultGrams: 150, kcal: 206, protein: 22.1, carbs: 0.0, fat: 12.4, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Menkė / balta žuvis', aliases: ['menkė', 'menkės', 'žuvis', 'žuvies', 'balta žuvis', 'lydeka', 'zuvis'], defaultGrams: 150, kcal: 105, protein: 22.8, carbs: 0.0, fat: 0.9, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Tunas savo sultyse', aliases: ['tunas', 'tuno', 'konservuotas tunas'], defaultGrams: 100, kcal: 116, protein: 25.5, carbs: 0.0, fat: 1.0, fiber: 0.0, sugar: 0.0, category: 'baltymai' },
        { name: 'Silkė', aliases: ['silkė', 'silkės', 'silke'], defaultGrams: 80, kcal: 203, protein: 18.0, carbs: 0.0, fat: 14.5, fiber: 0.0, sugar: 0.0, category: 'baltymai' },

        // Kiaušiniai ir pieno produktai
        { name: 'Vištos kiaušinis (virtas)', aliases: ['kiaušinis', 'kiaušiniai', 'kiaušinio', 'virtas kiaušinis', 'kiausinis', 'kiausiniai'], defaultGrams: 60, kcal: 155, protein: 12.6, carbs: 1.1, fat: 10.6, fiber: 0.0, sugar: 1.1, category: 'baltymai' },
        { name: 'Kiaušinienė / omletas', aliases: ['kiaušinienė', 'omletas', 'keptas kiaušinis', 'kiausiniene'], defaultGrams: 150, kcal: 168, protein: 11.2, carbs: 1.6, fat: 12.8, fiber: 0.0, sugar: 1.4, category: 'baltymai' },
        { name: 'Varškė (9% riebumo)', aliases: ['varškė', 'varškės', 'varske'], defaultGrams: 150, kcal: 159, protein: 16.7, carbs: 2.0, fat: 9.0, fiber: 0.0, sugar: 2.0, category: 'baltymai' },
        { name: 'Liesa varškė (0.5%)', aliases: ['liesa varškė', 'liesos varškės'], defaultGrams: 150, kcal: 88, protein: 18.0, carbs: 1.8, fat: 0.5, fiber: 0.0, sugar: 1.8, category: 'baltymai' },
        { name: 'Varškės sūrelis (glaistytas)', aliases: ['sūrelis', 'varškės sūrelis', 'surelis'], defaultGrams: 45, kcal: 335, protein: 11.0, carbs: 28.0, fat: 20.0, fiber: 0.4, sugar: 25.0, category: 'desertas' },
        { name: 'Graikiškas jogurtas (natūralus)', aliases: ['graikiškas jogurtas', 'natūralus jogurtas', 'jogurtas', 'jogurto'], defaultGrams: 150, kcal: 73, protein: 9.5, carbs: 3.9, fat: 2.0, fiber: 0.0, sugar: 3.6, category: 'pienas' },
        { name: 'Saldus vaisinis jogurtas', aliases: ['vaisinis jogurtas', 'saldus jogurtas'], defaultGrams: 150, kcal: 99, protein: 3.8, carbs: 14.5, fat: 2.8, fiber: 0.2, sugar: 12.5, category: 'pienas' },
        { name: 'Pienas (2.5%)', aliases: ['pienas', 'pieno'], defaultGrams: 250, kcal: 54, protein: 3.2, carbs: 4.8, fat: 2.5, fiber: 0.0, sugar: 4.8, category: 'pienas' },
        { name: 'Kefyras (2.5%)', aliases: ['kefyras', 'kefyro'], defaultGrams: 250, kcal: 51, protein: 3.0, carbs: 4.0, fat: 2.5, fiber: 0.0, sugar: 4.0, category: 'pienas' },
        { name: 'Fermentinis sūris', aliases: ['sūris', 'sūrio', 'fermentinis sūris', 'gouda', 'čederis', 'suris'], defaultGrams: 30, kcal: 356, protein: 25.0, carbs: 1.5, fat: 27.5, fiber: 0.0, sugar: 0.5, category: 'pienas' },
        { name: 'Grietinė (18%)', aliases: ['grietinė', 'grietinės', 'grietine'], defaultGrams: 30, kcal: 193, protein: 2.8, carbs: 3.5, fat: 18.0, fiber: 0.0, sugar: 3.5, category: 'riebalai' },
        { name: 'Sviestas', aliases: ['sviestas', 'sviesto'], defaultGrams: 10, kcal: 717, protein: 0.9, carbs: 0.1, fat: 81.1, fiber: 0.0, sugar: 0.1, category: 'riebalai' },

        // Kruopos, grūdai, makaronai, duona, bulvės
        { name: 'Virti ryžiai (balti)', aliases: ['virti ryžiai', 'virtų ryžių', 'ryžiai', 'ryžių', 'ryziai', 'balti ryžiai'], defaultGrams: 150, kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4, sugar: 0.1, category: 'grudai' },
        { name: 'Virti rudieji ryžiai', aliases: ['rudieji ryžiai', 'rudųjų ryžių'], defaultGrams: 150, kcal: 112, protein: 2.6, carbs: 23.5, fat: 0.9, fiber: 1.8, sugar: 0.3, category: 'grudai' },
        { name: 'Virti grikiai', aliases: ['virti grikiai', 'virtų grikių', 'grikiai', 'grikių', 'grikiu'], defaultGrams: 150, kcal: 110, protein: 3.8, carbs: 21.3, fat: 0.8, fiber: 3.2, sugar: 0.9, category: 'grudai' },
        { name: 'Avižinė košė (virta vandenyje / piene)', aliases: ['avižinė košė', 'avižinių dribsnių košė', 'avižos', 'avižiniai dribsniai', 'avizine kose'], defaultGrams: 250, kcal: 71, protein: 2.5, carbs: 12.0, fat: 1.5, fiber: 1.7, sugar: 0.5, category: 'grudai' },
        { name: 'Sausi avižiniai dribsniai', aliases: ['sausi dribsniai', 'avižiniai dribsniai sausi'], defaultGrams: 60, kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1, sugar: 1.0, category: 'grudai' },
        { name: 'Virti makaronai', aliases: ['makaronai', 'makaronų', 'virti makaronai', 'spagečiai'], defaultGrams: 150, kcal: 158, protein: 5.8, carbs: 30.9, fat: 0.9, fiber: 1.8, sugar: 0.6, category: 'grudai' },
        { name: 'Viso grūdo makaronai (virti)', aliases: ['viso grūdo makaronai', 'pilno grūdo makaronai'], defaultGrams: 150, kcal: 149, protein: 6.0, carbs: 28.5, fat: 1.2, fiber: 4.5, sugar: 0.8, category: 'grudai' },
        { name: 'Virtos bulvės', aliases: ['bulvės', 'bulvių', 'virtos bulvės', 'bulves'], defaultGrams: 150, kcal: 87, protein: 1.9, carbs: 20.1, fat: 0.1, fiber: 1.8, sugar: 0.9, category: 'grudai' },
        { name: 'Bulvių košė', aliases: ['bulvių košė', 'bulviu kose'], defaultGrams: 150, kcal: 105, protein: 2.1, carbs: 16.5, fat: 3.5, fiber: 1.5, sugar: 1.3, category: 'grudai' },
        { name: 'Keptos bulvės / fri', aliases: ['keptos bulvės', 'bulvytės fri', 'fri bulvytės'], defaultGrams: 150, kcal: 240, protein: 3.2, carbs: 32.0, fat: 11.0, fiber: 2.8, sugar: 0.5, category: 'grudai' },
        { name: 'Ruginė duona', aliases: ['ruginė duona', 'juoda duona', 'duona', 'duonos', 'rugine duona'], defaultGrams: 40, kcal: 259, protein: 8.5, carbs: 48.3, fat: 3.3, fiber: 5.8, sugar: 3.8, category: 'grudai' },
        { name: 'Batonas / balta duona', aliases: ['batonas', 'batono', 'balta duona', 'skrebutis'], defaultGrams: 35, kcal: 265, protein: 8.9, carbs: 49.4, fat: 3.2, fiber: 2.7, sugar: 5.0, category: 'grudai' },
        { name: 'Sumuštinis su sūriu ir kumpiu', aliases: ['sumuštinis', 'sumustinis', 'sumuštinis su sūriu', 'sumuštinis su kumpiu'], defaultGrams: 120, kcal: 235, protein: 12.5, carbs: 24.0, fat: 9.8, fiber: 2.1, sugar: 2.5, category: 'grudai' },

        // Ankštiniai
        { name: 'Virti lęšiai', aliases: ['lęšiai', 'lęšių', 'virti lęšiai', 'lesiai'], defaultGrams: 150, kcal: 116, protein: 9.0, carbs: 20.1, fat: 0.4, fiber: 7.9, sugar: 1.8, category: 'baltymai' },
        { name: 'Virti avinžirniai', aliases: ['avinžirniai', 'avinžirnių', 'avinzirniai'], defaultGrams: 150, kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6, sugar: 4.8, category: 'baltymai' },
        { name: 'Virtos pupelės', aliases: ['pupelės', 'pupelių', 'pupeles'], defaultGrams: 150, kcal: 127, protein: 8.7, carbs: 22.8, fat: 0.5, fiber: 6.4, sugar: 0.3, category: 'baltymai' },

        // Daržovės
        { name: 'Agurkai (švieži)', aliases: ['agurkas', 'agurkai', 'agurkų', 'šviežias agurkas', 'agurku'], defaultGrams: 100, kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5, sugar: 1.7, category: 'darzoves' },
        { name: 'Pomidorai (švieži)', aliases: ['pomidoras', 'pomidorai', 'pomidorų', 'pomidoru'], defaultGrams: 100, kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2, sugar: 2.6, category: 'darzoves' },
        { name: 'Morkos (šviežios)', aliases: ['morka', 'morkos', 'morkų', 'morku'], defaultGrams: 100, kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8, sugar: 4.7, category: 'darzoves' },
        { name: 'Brokoliai (virti / garuose)', aliases: ['brokoliai', 'brokolis', 'brokolių'], defaultGrams: 100, kcal: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3, sugar: 1.4, category: 'darzoves' },
        { name: 'Paprika (saldžioji)', aliases: ['paprika', 'paprikos', 'paprikų'], defaultGrams: 100, kcal: 31, protein: 1.0, carbs: 6.0, fat: 0.3, fiber: 2.1, sugar: 4.2, category: 'darzoves' },
        { name: 'Kopūstai (švieži)', aliases: ['kopūstas', 'kopūstai', 'kopūstų', 'pekino kopūstas'], defaultGrams: 100, kcal: 25, protein: 1.3, carbs: 5.8, fat: 0.1, fiber: 2.5, sugar: 3.2, category: 'darzoves' },
        { name: 'Burokėliai (virti)', aliases: ['burokėliai', 'burokėlių', 'burokeliai'], defaultGrams: 100, kcal: 44, protein: 1.7, carbs: 10.0, fat: 0.2, fiber: 2.0, sugar: 8.0, category: 'darzoves' },
        { name: 'Šviežių daržovių salotos', aliases: ['salotos', 'salotų', 'daržovių salotos', 'šviežios salotos'], defaultGrams: 120, kcal: 45, protein: 1.2, carbs: 5.5, fat: 2.0, fiber: 2.4, sugar: 2.8, category: 'darzoves' },
        { name: 'Avokadas', aliases: ['avokadas', 'avokado', 'avokadai'], defaultGrams: 80, kcal: 160, protein: 2.0, carbs: 8.5, fat: 14.7, fiber: 6.7, sugar: 0.7, category: 'riebalai' },

        // Vaisiai ir uogos
        { name: 'Obuolys', aliases: ['obuolys', 'obuoliai', 'obuolio', 'obuolių'], defaultGrams: 150, kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4, sugar: 10.4, category: 'vaisiai' },
        { name: 'Bananas', aliases: ['bananas', 'bananai', 'banano', 'bananų'], defaultGrams: 120, kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6, sugar: 12.2, category: 'vaisiai' },
        { name: 'Kriaušė', aliases: ['kriaušė', 'kriaušės', 'kriause'], defaultGrams: 150, kcal: 57, protein: 0.4, carbs: 15.2, fat: 0.1, fiber: 3.1, sugar: 9.8, category: 'vaisiai' },
        { name: 'Apelsinas / mandarinas', aliases: ['apelsinas', 'mandarinas', 'mandarinai', 'apelsinai'], defaultGrams: 130, kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4, sugar: 9.4, category: 'vaisiai' },
        { name: 'Uogos (šviežios / šaldytos)', aliases: ['uogos', 'uogų', 'braškės', 'šilauogės', 'mėlynės', 'avietės'], defaultGrams: 100, kcal: 48, protein: 0.8, carbs: 11.5, fat: 0.3, fiber: 3.2, sugar: 8.0, category: 'vaisiai' },
        { name: 'Vynuogės', aliases: ['vynuogės', 'vynuogių'], defaultGrams: 100, kcal: 69, protein: 0.7, carbs: 18.1, fat: 0.2, fiber: 0.9, sugar: 15.5, category: 'vaisiai' },

        // Riešutai ir sėklos
        { name: 'Riešutai (migdolai / graikiniai / žemės)', aliases: ['riešutai', 'riešutų', 'migdolai', 'graikiniai riešutai', 'anakardžiai', 'žemės riešutai', 'riesutai'], defaultGrams: 30, kcal: 605, protein: 20.0, carbs: 16.0, fat: 52.0, fiber: 8.5, sugar: 4.5, category: 'riebalai' },
        { name: 'Žemės riešutų sviestas', aliases: ['riešutų sviestas', 'žemės riešutų sviestas'], defaultGrams: 20, kcal: 588, protein: 25.0, carbs: 20.0, fat: 50.0, fiber: 6.0, sugar: 9.0, category: 'riebalai' },
        { name: 'Alyvuogių aliejus', aliases: ['aliejus', 'alyvuogių aliejus'], defaultGrams: 10, kcal: 884, protein: 0.0, carbs: 0.0, fat: 100.0, fiber: 0.0, sugar: 0.0, category: 'riebalai' },

        // Populiarūs patiekalai, greitas maistas ir kepiniai
        { name: 'Cinamoninė bandelė', aliases: ['cinamoninė bandelė', 'cinamoninės bandelės', 'cinamonine bandele', 'cinamonines bandeles', 'bandelė su cinamonu', 'cinnamon roll'], defaultGrams: 95, kcal: 375, protein: 6.8, carbs: 54.0, fat: 14.5, fiber: 2.1, sugar: 22.0, category: 'greitas_desertas' },
        { name: 'Submarinas (ilgas sumuštinis su mėsa ir padažu)', aliases: ['submarinas', 'submarino', 'submarinai', 'subway', 'subas', 'ilgas sumuštinis', 'bagetas su kumpiu', 'bagetas su vištiena'], defaultGrams: 260, kcal: 238, protein: 11.2, carbs: 28.5, fat: 8.6, fiber: 2.2, sugar: 4.0, category: 'greitas_maistas' },
        { name: 'Cheeseburger (sūrio mėsainis)', aliases: ['cheeseburger', 'cheeseburgeris', 'čizburgeris', 'cizburgeris', 'sūrio mėsainis', 'surio mesainis'], defaultGrams: 130, kcal: 263, protein: 13.5, carbs: 26.5, fat: 11.4, fiber: 1.4, sugar: 5.5, category: 'greitas_maistas' },
        { name: 'Dvigubas mėsainis / Big Mac', aliases: ['big mac', 'bigmac', 'dvigubas mėsainis', 'double cheeseburger', 'whopper'], defaultGrams: 220, kcal: 257, protein: 12.2, carbs: 20.5, fat: 13.8, fiber: 1.5, sugar: 4.2, category: 'greitas_maistas' },
        { name: 'Mėsainis (burgeris)', aliases: ['mėsainis', 'burgeris', 'hamburgeris', 'vištienos burgeris', 'mcchicken'], defaultGrams: 180, kcal: 254, protein: 13.0, carbs: 24.0, fat: 12.0, fiber: 1.3, sugar: 4.5, category: 'greitas_maistas' },
        { name: 'Vištienos kepsneliai (nagetsai)', aliases: ['nagetsai', 'nuggets', 'vištienos nagetsai', 'vištienos kepsneliai', 'chicken nuggets'], defaultGrams: 120, kcal: 296, protein: 14.8, carbs: 16.5, fat: 19.0, fiber: 0.9, sugar: 0.5, category: 'greitas_maistas' },
        { name: 'Gruzdintos bulvytės (fri)', aliases: ['fri', 'bulvytės fri', 'gruzdintos bulvytės', 'french fries', 'fries'], defaultGrams: 130, kcal: 312, protein: 3.4, carbs: 41.4, fat: 14.7, fiber: 3.8, sugar: 0.3, category: 'greitas_maistas' },
        { name: 'Dešrainis (hotdogas)', aliases: ['hotdogas', 'hot dog', 'dešrainis', 'desrainis', 'bandelė su dešrele', 'bandele su desrele'], defaultGrams: 140, kcal: 280, protein: 10.5, carbs: 25.0, fat: 15.2, fiber: 1.2, sugar: 4.5, category: 'greitas_maistas' },
        { name: 'Kebabas / lavašas su vištiena', aliases: ['kebabas', 'lavašas', 'kebabo', 'kebabas lavaše', 'kebabas lėkštėje', 'tortilija su vištiena'], defaultGrams: 320, kcal: 215, protein: 11.5, carbs: 21.0, fat: 9.5, fiber: 2.0, sugar: 2.5, category: 'greitas_maistas' },
        { name: 'Pica (su sūriu ir kumpiu / pepperoni)', aliases: ['pica', 'picos', 'picos gabalėlis', 'pepperoni pica', 'margarita pica'], defaultGrams: 160, kcal: 266, protein: 11.4, carbs: 33.0, fat: 10.1, fiber: 2.3, sugar: 3.6, category: 'greitas_maistas' },
        { name: 'Kibinas su mėsa', aliases: ['kibinas', 'kibinai', 'kibino', 'kibinas su vištiena', 'kibinas su kiauliena'], defaultGrams: 130, kcal: 318, protein: 11.5, carbs: 30.0, fat: 16.8, fiber: 1.5, sugar: 1.8, category: 'greitas_maistas' },
        { name: 'Čeburekas', aliases: ['čeburekas', 'čeburekai', 'ceburekas', 'ceburekai'], defaultGrams: 160, kcal: 335, protein: 11.0, carbs: 27.5, fat: 20.0, fiber: 1.4, sugar: 1.5, category: 'greitas_maistas' },
        { name: 'Greiti makaronai (Rollton / Ramen)', aliases: ['rollton', 'ramen', 'greiti makaronai', 'bomžpakis', 'bomzpakis', 'greitai paruošiami makaronai'], defaultGrams: 350, kcal: 132, protein: 2.8, carbs: 17.5, fat: 5.5, fiber: 0.9, sugar: 1.2, category: 'greitas_maistas' },
        { name: 'Sušiai (sushi rinkinys)', aliases: ['sušiai', 'sushi', 'sušis', 'susiai', 'makiai'], defaultGrams: 200, kcal: 145, protein: 5.8, carbs: 26.5, fat: 1.8, fiber: 1.0, sugar: 4.5, category: 'patiekalas' },
        { name: 'Cepelinai su mėsa', aliases: ['cepelinai', 'cepelinas'], defaultGrams: 300, kcal: 155, protein: 5.5, carbs: 18.5, fat: 6.5, fiber: 1.2, sugar: 1.0, category: 'patiekalas' },
        { name: 'Žemaičių blynai', aliases: ['žemaičių blynai', 'zemaiciu blynai'], defaultGrams: 250, kcal: 198, protein: 7.2, carbs: 21.5, fat: 9.2, fiber: 1.6, sugar: 1.2, category: 'patiekalas' },
        { name: 'Koldūnai su mėsa', aliases: ['koldūnai', 'koldunai', 'virti koldūnai', 'kepti koldūnai'], defaultGrams: 220, kcal: 235, protein: 10.5, carbs: 27.0, fat: 9.5, fiber: 1.5, sugar: 1.0, category: 'patiekalas' },
        { name: 'Balandėliai', aliases: ['balandėliai', 'balandeliai'], defaultGrams: 250, kcal: 138, protein: 8.2, carbs: 11.5, fat: 6.5, fiber: 1.8, sugar: 2.5, category: 'patiekalas' },
        { name: 'Šašlykas (kiaulienos / vištienos)', aliases: ['šašlykas', 'šašlykai', 'saslykas'], defaultGrams: 200, kcal: 225, protein: 23.0, carbs: 1.5, fat: 14.0, fiber: 0.2, sugar: 1.0, category: 'baltymai' },
        { name: 'Blyneliai / lietiniai', aliases: ['blynai', 'blyneliai', 'lietiniai', 'lietiniai blynai'], defaultGrams: 150, kcal: 210, protein: 6.5, carbs: 28.0, fat: 8.0, fiber: 1.0, sugar: 6.5, category: 'patiekalas' },
        { name: 'Varškėčiai', aliases: ['varškėčiai', 'varškėtis', 'varskeciai'], defaultGrams: 150, kcal: 225, protein: 14.5, carbs: 21.0, fat: 9.0, fiber: 0.8, sugar: 6.0, category: 'patiekalas' },

        // Saldumynai, bandelės ir nesveiki užkandžiai
        { name: 'Kruasanas (sviestinis / su šokoladu)', aliases: ['kruasanas', 'kruasanai', 'croissant'], defaultGrams: 70, kcal: 406, protein: 8.2, carbs: 45.8, fat: 21.0, fiber: 2.6, sugar: 11.3, category: 'greitas_desertas' },
        { name: 'Spurga (su glajumi / įdaru)', aliases: ['spurga', 'spurgos', 'spurgų', 'donut', 'donatas'], defaultGrams: 70, kcal: 421, protein: 4.9, carbs: 50.8, fat: 22.9, fiber: 1.7, sugar: 23.5, category: 'greitas_desertas' },
        { name: 'Bandelė (saldi / su varške / su aguonomis)', aliases: ['bandelė', 'bandelės', 'bandele', 'bandelė su varške', 'bandelė su aguonomis', 'bandelė su sūriu'], defaultGrams: 85, kcal: 345, protein: 7.5, carbs: 52.0, fat: 12.0, fiber: 2.0, sugar: 16.0, category: 'greitas_desertas' },
        { name: 'Šokoladinis batonėlis (Snickers / Twix / Mars)', aliases: ['snickers', 'twix', 'mars', 'bounty', 'kitkat', 'lion', 'batonėlis', 'šokoladinis batonėlis', 'kinder', 'kinder bueno'], defaultGrams: 50, kcal: 488, protein: 7.5, carbs: 60.5, fat: 24.0, fiber: 2.3, sugar: 50.5, category: 'greitas_desertas' },
        { name: 'Guminukai / saldainiai', aliases: ['guminukai', 'haribo', 'saldainiai', 'saldainis', 'ledinukas'], defaultGrams: 50, kcal: 343, protein: 5.5, carbs: 78.0, fat: 0.2, fiber: 0.0, sugar: 52.0, category: 'greitas_desertas' },
        { name: 'Tortas / pyragas / tinginys', aliases: ['tortas', 'pyragas', 'tinginys', 'šakotis', 'keksas', 'pyragėlis', 'vaflis', 'vafliai'], defaultGrams: 100, kcal: 385, protein: 5.5, carbs: 51.0, fat: 18.0, fiber: 1.5, sugar: 28.0, category: 'greitas_desertas' },
        { name: 'Juodasis šokoladas (70%)', aliases: ['juodasis šokoladas', 'juodo šokolado'], defaultGrams: 25, kcal: 598, protein: 7.8, carbs: 45.9, fat: 42.6, fiber: 10.9, sugar: 24.0, category: 'desertas' },
        { name: 'Pieniškas šokoladas / šokoladukas', aliases: ['šokoladas', 'šokolado', 'šokoladukas', 'sokoladas'], defaultGrams: 40, kcal: 535, protein: 7.6, carbs: 59.4, fat: 29.7, fiber: 3.4, sugar: 51.5, category: 'greitas_desertas' },
        { name: 'Bulvių traškučiai (čipsai / Doritos)', aliases: ['traškučiai', 'čipsai', 'cipsai', 'bulvių traškučiai', 'lays', 'pringles', 'doritos', 'estrellos'], defaultGrams: 50, kcal: 536, protein: 7.0, carbs: 53.0, fat: 34.6, fiber: 4.8, sugar: 0.3, category: 'greitas_desertas' },
        { name: 'Kukurūzų spragėsiai (popcorn)', aliases: ['popcorn', 'spragėsiai', 'kukurūzų spragėsiai'], defaultGrams: 50, kcal: 465, protein: 9.0, carbs: 58.0, fat: 22.0, fiber: 10.0, sugar: 2.0, category: 'greitas_desertas' },
        { name: 'Sausainiai / Oreo', aliases: ['sausainiai', 'sausainis', 'sausainių', 'oreo', 'krekeriai'], defaultGrams: 45, kcal: 472, protein: 6.2, carbs: 67.0, fat: 20.0, fiber: 2.5, sugar: 29.0, category: 'greitas_desertas' },
        { name: 'Ledai (plombyras)', aliases: ['ledai', 'ledų'], defaultGrams: 80, kcal: 207, protein: 3.5, carbs: 23.6, fat: 11.0, fiber: 0.5, sugar: 21.2, category: 'desertas' },

        // Padažai
        { name: 'Kečupas (pomidorų padažas)', aliases: ['kečupas', 'kecupas', 'pomidorų padažas'], defaultGrams: 20, kcal: 112, protein: 1.7, carbs: 25.8, fat: 0.1, fiber: 0.3, sugar: 22.8, category: 'riebalai' },
        { name: 'Majonezas / česnakinis padažas', aliases: ['majonezas', 'česnakinis padažas', 'cesnakinis padazas', 'padažas'], defaultGrams: 20, kcal: 620, protein: 1.0, carbs: 3.5, fat: 67.0, fiber: 0.0, sugar: 2.5, category: 'riebalai' },

        // Gėrimai (100 ml)
        { name: 'Vanduo', aliases: ['vanduo', 'stalo vanduo', 'mineralinis vanduo'], defaultGrams: 250, kcal: 0, protein: 0.0, carbs: 0.0, fat: 0.0, fiber: 0.0, sugar: 0.0, category: 'gerimai' },
        { name: 'Nesaldinta arbata / kava', aliases: ['arbata', 'žalioji arbata', 'juoda arbata', 'kava', 'nesaldinta arbata'], defaultGrams: 250, kcal: 1, protein: 0.0, carbs: 0.2, fat: 0.0, fiber: 0.0, sugar: 0.0, category: 'gerimai' },
        { name: 'Kava su pienu (Latte / Cappuccino)', aliases: ['latte', 'cappuccino', 'kapučino', 'kava su pienu'], defaultGrams: 250, kcal: 48, protein: 2.4, carbs: 5.5, fat: 1.8, fiber: 0.0, sugar: 5.0, category: 'gerimai' },
        { name: 'Obuolių / apelsinų sultys', aliases: ['sultys', 'obuolių sultys', 'apelsinų sultys', 'sulčių'], defaultGrams: 250, kcal: 45, protein: 0.5, carbs: 10.8, fat: 0.1, fiber: 0.2, sugar: 9.5, category: 'gerimai' },
        { name: 'Saldus gazuotas gėrimas (Cola / Fanta / Sprite)', aliases: ['kola', 'coca cola', 'cola', 'pepsi', 'limonadas', 'sprite', 'fanta', 'gazuotas gėrimas'], defaultGrams: 330, kcal: 42, protein: 0.0, carbs: 10.6, fat: 0.0, fiber: 0.0, sugar: 10.6, category: 'greitas_gerimas' },
        { name: 'Energetinis gėrimas (Red Bull / Monster)', aliases: ['energetinis', 'energetinis gėrimas', 'red bull', 'monster', 'burn', 'battery'], defaultGrams: 250, kcal: 46, protein: 0.0, carbs: 11.2, fat: 0.0, fiber: 0.0, sugar: 11.0, category: 'greitas_gerimas' },
        { name: 'Šalta arbata (saldi)', aliases: ['šalta arbata', 'salta arbata', 'nestea', 'fuzetea', 'lipton'], defaultGrams: 330, kcal: 30, protein: 0.0, carbs: 7.4, fat: 0.0, fiber: 0.0, sugar: 7.2, category: 'greitas_gerimas' },
        { name: 'Pieno kokteilis (Milkshake)', aliases: ['milkshake', 'pieno kokteilis', 'kokteilis'], defaultGrams: 300, kcal: 112, protein: 3.4, carbs: 17.5, fat: 3.2, fiber: 0.2, sugar: 16.0, category: 'greitas_gerimas' },
        { name: 'Kakava su pienu', aliases: ['kakava', 'kakavos', 'karštas šokoladas'], defaultGrams: 250, kcal: 76, protein: 3.3, carbs: 10.5, fat: 2.3, fiber: 0.6, sugar: 8.8, category: 'gerimai' }
    ];

    function normalizeText(str) {
        return String(str || '')
            .toLowerCase()
            .replace(/ą/g, 'a').replace(/č/g, 'c').replace(/ę/g, 'e').replace(/ė/g, 'e')
            .replace(/į/g, 'i').replace(/š/g, 's').replace(/ų/g, 'u').replace(/ū/g, 'u').replace(/ž/g, 'z')
            .replace(/[^\w\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function findProductInDb(query) {
        const qNorm = normalizeText(query);
        if (!qNorm) return null;

        let bestMatch = null;
        let bestScore = 0;

        for (const prod of PRODUCTS_PER_100G) {
            const candidates = [prod.name, ...(prod.aliases || [])];
            for (const c of candidates) {
                const cNorm = normalizeText(c);
                if (!cNorm) continue;
                if (qNorm === cNorm) {
                    return prod;
                }
                if (qNorm.includes(cNorm) && cNorm.length >= 4) {
                    const score = cNorm.length * 2;
                    if (score > bestScore) {
                        bestScore = score;
                        bestMatch = prod;
                    }
                } else if (cNorm.includes(qNorm) && qNorm.length >= 4) {
                    const score = qNorm.length;
                    if (score > bestScore) {
                        bestScore = score;
                        bestMatch = prod;
                    }
                }
            }
        }
        return bestMatch;
    }

    function calcForGrams(per100, grams) {
        const factor = Math.max(0, Number(grams) || 0) / 100;
        return {
            kcal: Math.round((per100.kcal || 0) * factor),
            protein: Number(((per100.protein || 0) * factor).toFixed(1)),
            carbs: Number(((per100.carbs || 0) * factor).toFixed(1)),
            fat: Number(((per100.fat || 0) * factor).toFixed(1)),
            fiber: Number(((per100.fiber || 0) * factor).toFixed(1)),
            sugar: Number(((per100.sugar || 0) * factor).toFixed(1))
        };
    }

    /**
     * Išmanus lietuviško teksto analizatorius (pvz., „200 g vištienos krūtinėlės, 150 g virtų ryžių ir 100 g agurkų.“)
     * Grąžina atpažintų produktų sąrašą su tiksliomis maistinėmis vertėmis iš duomenų bazės.
     */
    function parseFoodTextLocally(rawText) {
        const text = String(rawText || '').trim();
        if (!text) return [];

        const segments = text
            .split(/(?:[\n,;+]+|\s+ir\s+)/i)
            .map((s) => s.replace(/[.!?]+$/, '').trim())
            .filter(Boolean);

        const results = [];

        for (const seg of segments) {
            let grams = null;
            let quantityEstimated = false;
            let estimationNote = '';
            let cleanName = seg;

            const kgMatch = seg.match(/(\d+(?:[.,]\d+)?)\s*kg\b/i);
            const gMatch = seg.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram[ųai]*|ml)\b/i);
            const vntMatch = seg.match(/^(\d+(?:[.,]\d+)?)\s*(?:vnt\.?|gab\.?|riek\.?|stikl\.?|puod\.?)?\s+(.+)/i);

            if (kgMatch) {
                grams = Math.round(parseFloat(kgMatch[1].replace(',', '.')) * 1000);
                cleanName = seg.replace(kgMatch[0], '').trim();
            } else if (gMatch) {
                grams = Math.round(parseFloat(gMatch[1].replace(',', '.')));
                cleanName = seg.replace(gMatch[0], '').trim();
            } else if (vntMatch && !/^\d{3,}/.test(vntMatch[1])) {
                const count = parseFloat(vntMatch[1].replace(',', '.'));
                cleanName = vntMatch[2].trim();
                const foundForUnit = findProductInDb(cleanName);
                const unitWeight = foundForUnit ? foundForUnit.defaultGrams : 100;
                grams = Math.round(count * unitWeight);
                quantityEstimated = true;
                estimationNote = `Apytiksliai pagal ${count} vnt. (~${unitWeight} g/vnt.)`;
            }

            cleanName = cleanName.replace(/^[-–•:\s]+|[-–•:\s]+$/g, '').trim();
            if (!cleanName) continue;

            const dbMatch = findProductInDb(cleanName);
            if (grams === null || isNaN(grams) || grams <= 0) {
                grams = dbMatch ? dbMatch.defaultGrams : 100;
                quantityEstimated = true;
                estimationNote = 'Kiekis nenurodytas – pritaikyta vidutinė porcija (galite patikslinti gramus)';
            }

            if (dbMatch) {
                const macros = calcForGrams(dbMatch, grams);
                results.push({
                    name: dbMatch.name,
                    originalInput: seg,
                    grams,
                    quantityEstimated,
                    estimationNote,
                    source: 'db',
                    per100: {
                        kcal: dbMatch.kcal,
                        protein: dbMatch.protein,
                        carbs: dbMatch.carbs,
                        fat: dbMatch.fat,
                        fiber: dbMatch.fiber,
                        sugar: dbMatch.sugar
                    },
                    ...macros
                });
            } else {
                let est = { kcal: 120, protein: 5.0, carbs: 14.0, fat: 4.5, fiber: 1.5, sugar: 2.0 };
                if (window.SchoolCanteenBridge && typeof window.SchoolCanteenBridge.estimateDishNutrition === 'function') {
                    const cEst = window.SchoolCanteenBridge.estimateDishNutrition(cleanName);
                    if (cEst && cEst.kcal > 0) {
                        est = {
                            kcal: Math.round(cEst.kcal),
                            protein: Number((cEst.protein || 0).toFixed(1)),
                            carbs: Number((cEst.carbs || 0).toFixed(1)),
                            fat: Number((cEst.fat || 0).toFixed(1)),
                            fiber: Number((cEst.fiber || 0).toFixed(1)),
                            sugar: Number(((cEst.carbs || 0) * 0.15).toFixed(1))
                        };
                    }
                }
                const macros = calcForGrams(est, grams);
                results.push({
                    name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
                    originalInput: seg,
                    grams,
                    quantityEstimated: true,
                    estimationNote: estimationNote || 'Produkto nėra bazėje – pateiktas apytikslis įvertinimas (patikrinkite arba naudokite AI analizę)',
                    source: 'estimate',
                    per100: est,
                    ...macros
                });
            }
        }

        return results;
    }

    function searchProducts(query, limit = 8) {
        const qNorm = normalizeText(query);
        if (!qNorm) return PRODUCTS_PER_100G.slice(0, limit);
        return PRODUCTS_PER_100G.filter((p) => {
            if (normalizeText(p.name).includes(qNorm)) return true;
            return (p.aliases || []).some((a) => normalizeText(a).includes(qNorm));
        }).slice(0, limit);
    }

    return {
        PRODUCTS_PER_100G,
        findProductInDb,
        calcForGrams,
        parseFoodTextLocally,
        searchProducts
    };
})();
