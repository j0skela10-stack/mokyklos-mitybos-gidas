# 🥗 Mokyklos mitybos gidas
### STEAM projektas • Kūrėjai: **Pijus, Ignas ir Dominykas**

---

## 🎯 Apie projektą

> „Mokyklos mitybos gidas – tai Pijaus, Igno ir Dominyko STEAM projektas. Jo tikslas – pasitelkiant dirbtinį intelektą analizuoti mokyklos valgyklos savaitės valgiaraštį ir ieškoti būdų, kaip maistą padaryti įvairesnį bei palankesnį sveikatai.“

Svetainė skirta **tik mokyklos valgyklos maisto ir gėrimų** penkių dienų (pirmadienio–penktadienio) meniu analizei ir jo tobulinimui. Joje nėra jokio sporto, treniruočių, miego, kalorijų sekimo, kūno svorio stebėjimo ar asmeninių dietų.

---

## 🚀 Kaip paleisti svetainę ir prijungti AI API?

### 1 būdas: Windows kompiuteryje (nereikia jokių papildomų programų)
1. Dukart spustelėkite failą **`paleisti-serveri.bat`** (jis paleidžia vietinį serverį `server.ps1` adresu `http://localhost:8080` ir automatiškai atidaro naršyklę).
2. Įrašykite savo **Google Gemini API** (`GEMINI_API_KEY`) arba **OpenAI API** (`OPENAI_API_KEY`) raktą:
   - Arba tiesiai svetainės viršuje paspaudę **„AI API ryšio nustatymai“** (raktas bus saugiai įrašytas į serverio `.env` failą ir niekada nebus saugomas naršyklėje),
   - Arba nukopijuokite `.env.example` į `.env` ir įrašykite raktą ten.

### 2 būdas: Su Node.js (`server.js`)
1. Nukopijuokite `.env.example` į `.env` ir įrašykite `GEMINI_API_KEY=...` arba `OPENAI_API_KEY=...`.
2. Paleiskite:
   ```bash
   node server.js
   ```
3. Atidarykite `http://localhost:8080`.

---

## ✨ Pagrindinės funkcijos

- **Penkių dienų valgiaraščio įvedimas (Pirmadienis–Penktadienis):**
  - 6 struktūruoti laukai kiekvienai dienai (sriuba/pirmasis patiekalas, pagrindinis patiekalas, garnyras, salotos/daržovės, gėrimas, desertas/papildomas maistas).
  - Galimybė įklijuoti visos dienos meniu į vieną didelį teksto lauką (ir vienu paspaudimu paskirstyti į 6 laukelius) arba įklijuoti visos savaitės tekstą iš karto.
  - Automatinis įvestų duomenų išsaugojimas naršyklėje (`localStorage`).
- **Tikra serverio pusės AI analizė:**
  - Įvertina meniu įvairovę, daržovių ir vaisių kiekį, baltymų šaltinius (žuvį, kiaušinius, mėsą, ankštinius), viso grūdo produktus, garnyrų derėjimą, gėrimus ir desertus bei patiekalų pasikartojimą.
  - **A. Bendras savaitės įvertinimas** (balas nuo 1 iki 10, paaiškinimas, kas gerai, pagrindinės problemos, 8 kriterijų suvestinė, pastebėti faktai ir prielaidos).
  - **B. Kiekvienos dienos analizė** (kas gerai, ko trūksta, ką AI pakeistų, ką pridėtų, konkretus patobulintos dienos meniu pavyzdys).
  - **C. Konkretūs pakeitimai** (praktiški ir mokyklos valgyklai pritaikomi pasiūlymai).
  - **D. Patobulintas penkių dienų meniu** (išsaugoti geri originalūs patiekalai ir aiškiai pažymėti bei paaiškinti pakeitimai).
- **Rezultatų spausdinimas ir išsaugojimas:**
  - Galimybė atsispausdinti ataskaitą (`🖨️ Atsispausdinti rezultatus`) arba atsisiųsti `.html` ir `.txt` formatu.
