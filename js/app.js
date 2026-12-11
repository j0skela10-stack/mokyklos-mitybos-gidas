/**
 * „Mokyklos mitybos gidas“ – Pagrindinė kliento pusės logika
 * STEAM projektas: Pijus, Ignas ir Dominykas
 *
 * Svarbu:
 * - Analizuojamas tik mokyklos valgyklos maistas ir gėrimai (5 savaitės dienos).
 * - Jokių API raktų naršyklės kode ar localStorage nėra ir negali būti.
 * - Visi įvesti valgiaraščio duomenys automatiškai išsaugomi naršyklės localStorage.
 */

(function () {
    'use strict';

    const STORAGE_KEY_MENU = 'mokyklos_mitybos_gidas_menu_v4';
    const STORAGE_KEY_ANALYSIS = 'mokyklos_mitybos_gidas_analysis_v4';
    const STORAGE_KEY_CUSTOM_DISHES = 'mokyklos_mitybos_gidas_custom_dishes_v1';

    const DAYS_CONFIG = [
        { id: 'pirmadienis', number: 1, name: 'Pirmadienis', acc: 'pirmadienio' },
        { id: 'antradienis', number: 2, name: 'Antradienis', acc: 'antradienio' },
        { id: 'treciadienis', number: 3, name: 'Trečiadienis', acc: 'trečiadienio' },
        { id: 'ketvirtadienis', number: 4, name: 'Ketvirtadienis', acc: 'ketvirtadienio' },
        { id: 'penktadienis', number: 5, name: 'Penktadienis', acc: 'penktadienio' }
    ];

    const DISH_FIELDS = [
        {
            key: 'sriuba',
            label: 'Sriuba',
            icon: '🍲',
            placeholder: 'Nepasirinkta (neprivaloma)'
        },
        {
            key: 'pagrindinis',
            label: 'Pagrindinis patiekalas',
            icon: '🍽️',
            placeholder: 'Pasirinkite viršuje…'
        },
        {
            key: 'garnyras',
            label: 'Garnyras',
            icon: '🌾',
            placeholder: 'Pasirinkite viršuje…'
        },
        {
            key: 'salotos',
            label: 'Salotos ir daržovės',
            icon: '🥗',
            placeholder: 'Pasirinkite viršuje…'
        },
        {
            key: 'gerimas',
            label: 'Gėrimas',
            icon: '🥛',
            placeholder: 'Pasirinkite viršuje…'
        },
        {
            key: 'desertas',
            label: 'Priedai ir desertai',
            icon: '🍎',
            placeholder: 'Pasirinkite viršuje…'
        }
    ];

    // Tikrasis mūsų mokyklos valgyklos 5 dienų pietų meniu (sriuba pasirenkama mygtukais viršuje)
    const SAMPLE_SCHOOL_MENU = {
        pirmadienis: {
            sriuba: '',
            pagrindinis: 'Vištienos troškinys (120 g)',
            garnyras: 'Virti grikiai (100 g)',
            salotos: 'Pekino, morkų ir agurkų salotos (100 g)',
            gerimas: 'Stalo vanduo, paskanintas apelsinu',
            desertas: 'Ruginė duona (20 g)',
            pilnasTekstas: ''
        },
        antradienis: {
            sriuba: '',
            pagrindinis: 'Troškinta kiauliena su morkomis ir salierais (100 g)',
            garnyras: 'Virtos bulvės (100 g)',
            salotos: 'Burokėlių salotos (100 g)',
            gerimas: 'Stalo vanduo su agurku',
            desertas: 'Duona (40 g)',
            pilnasTekstas: ''
        },
        treciadienis: {
            sriuba: '',
            pagrindinis: 'Troškinta kalakutiena su brokolių padažu (130 g)',
            garnyras: 'Bulvių košė (100 g)',
            salotos: 'Morkų salotos (100 g)',
            gerimas: 'Stalo vanduo su uogomis',
            desertas: 'Trintos uogos (50 g)',
            pilnasTekstas: ''
        },
        ketvirtadienis: {
            sriuba: '',
            pagrindinis: 'Jautienos-kiaulienos kukulis su raugintų daržovių padažu (110 g)',
            garnyras: 'Makaronai (100 g)',
            salotos: 'Cukinijų, agurkų ir morkų salotos (100 g)',
            gerimas: 'Stalo vanduo su citrina',
            desertas: 'Ruginė duona (20 g)',
            pilnasTekstas: ''
        },
        penktadienis: {
            sriuba: '',
            pagrindinis: 'Garuose kepta žuvis (130 g)',
            garnyras: 'Ryžiai (100 g)',
            salotos: 'Pekino kopūstų, paprikų ir agurkų salotos (100 g)',
            gerimas: 'Stalo vanduo su mėta',
            desertas: 'Vanilinis varškės apkepas (200 g)',
            pilnasTekstas: ''
        }
    };

    // Visi siūlomi mokyklos valgyklos patiekalai pagal kiekvienos dienos meniu lapą
    const REAL_SCHOOL_CONFIG = {
        pirmadienis: {
            code: '1-1',
            sriubos: [
                'Burokėlių sriuba (150 g)'
            ],
            pagrindiniai: [
                'Vištienos troškinys (120 g)',
                'Ryžių plovas su vištiena (150 g)',
                'Ryžių plovas su daržovėmis (200 g)',
                'Sklindžiai su varške (150 g)'
            ],
            garnyrai: [
                'Virti grikiai (100 g)',
                'Virti ryžiai (100 g)'
            ],
            salotos: [
                'Pekino, morkų ir agurkų salotos (100 g)',
                'Dienos salotos (100 g)'
            ],
            priedai: [
                'Ruginė duona (20 g)',
                'Grietinė (50 g)',
                'Trintos uogos (50 g)'
            ],
            gerimai: [
                'Stalo vanduo, paskanintas apelsinu'
            ]
        },
        antradienis: {
            // Tiksliai pagal dienos pietų meniu lapą 1-2 (11 m.+ porcijos)
            code: '1-2',
            sriubos: [
                'Žiedinių kopūstų sriuba (150 g)'
            ],
            pagrindiniai: [
                'Pupelių, salierų ir morkų troškinys',
                'Troškinta kiauliena su morkomis ir salierais (100 g)',
                'Kiaulienos šnicelis (90 g)',
                'Lietiniai su kiaulienos įdaru (200 g)',
                'Varškėtis (130 g)'
            ],
            garnyrai: [
                'Virtos bulvės (100 g)',
                'Grikiai (100 g)'
            ],
            salotos: [
                'Burokėlių salotos (100 g)',
                'Dienos salotos (100 g)'
            ],
            priedai: [
                'Grietinė (50 g)',
                'Trintos uogos (50 g)',
                'Duona (40 g)'
            ],
            gerimai: [
                'Stalo vanduo su agurku'
            ]
        },
        treciadienis: {
            code: '1-3',
            sriubos: [
                'Pupelių sriuba (150 g)',
                'Šviežių kopūstų sriuba (150 g)'
            ],
            pagrindiniai: [
                'Troškinta kalakutiena su brokolių padažu (130 g)',
                'Kepta vištienos šlaunelių mėsa (120 g)',
                'Kalakutienos maltinukas (110 g)',
                'Orkaitėje kepti varškėčiai (130 g)',
                'Avinžirnių troškinys su daržovėmis (150 g)'
            ],
            garnyrai: [
                'Bulvių košė (100 g)',
                'Ryžiai (100 g)'
            ],
            salotos: [
                'Morkų salotos (100 g)',
                'Dienos salotos (100 g)'
            ],
            priedai: [
                'Trintos uogos (50 g)',
                'Ruginė duona (20 g)',
                'Grietinė (50 g)'
            ]
        },
        ketvirtadienis: {
            code: '1-4',
            sriubos: [
                'Avinžirnių sriuba su žolelėmis (150 g)',
                'Burokėlių sriuba (150 g)'
            ],
            pagrindiniai: [
                'Jautienos-kiaulienos kukulis su raugintų daržovių padažu (110 g)',
                'Kiaulienos nugarinės kepsnys (120 g)',
                'Kiaulienos guliašas (120 g)',
                'Lazanija su daržovėmis (230 g)',
                'Varškės apkepas su razinomis (160 g)'
            ],
            garnyrai: [
                'Makaronai (100 g)',
                'Grikiai (100 g)'
            ],
            salotos: [
                'Cukinijų, agurkų ir morkų salotos (100 g)',
                'Dienos salotos (100 g)'
            ],
            priedai: [
                'Ruginė duona (20 g)',
                'Grietinė (50 g)',
                'Trintos uogos (50 g)'
            ]
        },
        penktadienis: {
            code: '3-5',
            sriubos: [
                'Daržovių sriuba su makaronais (150 g)',
                'Žirnių sriuba (150 g)'
            ],
            pagrindiniai: [
                'Garuose kepta žuvis (130 g)',
                'Orkaitėje keptas žuvies maltinukas (100 g)',
                'Įdaryta paprika su ryžiais ir sūriu (150 g)',
                'Vanilinis varškės apkepas (200 g)'
            ],
            garnyrai: [
                'Ryžiai (100 g)',
                'Keptos bulvės (100 g)'
            ],
            salotos: [
                'Pekino kopūstų, paprikų ir agurkų salotos (100 g)',
                'Dienos salotos (100 g)'
            ],
            priedai: [
                'Vanilinis varškės apkepas (200 g)',
                'Trintos uogos (50 g)',
                'Grietinė (50 g)'
            ]
        }
    };

    // Nustatome API bazinį adresą (veikia ir per http://localhost:8080, ir atidarius index.html tiesiogiai, jei serveris paleistas)
    function getApiBaseUrl() {
        if (window.location.protocol === 'file:') {
            return 'http://localhost:8080';
        }
        return '';
    }

    function createEmptyMenu() {
        const menu = {};
        for (const day of DAYS_CONFIG) {
            menu[day.id] = {
                sriuba: '',
                pagrindinis: '',
                garnyras: '',
                salotos: '',
                gerimas: '',
                desertas: '',
                pilnasTekstas: ''
            };
        }
        return menu;
    }

    let currentMenu = loadMenuFromStorage();
    let currentAnalysisRecord = loadAnalysisFromStorage();
    let customDishes = loadCustomDishesFromStorage();
    let serverStatus = {
        serverRunning: false,
        configured: false,
        provider: null,
        model: null
    };

    function loadCustomDishesFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_DISHES);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            console.warn('Nepavyko užkrauti nuosavų patiekalų:', e);
            return [];
        }
    }

    function saveCustomDishesToStorage() {
        try {
            localStorage.setItem(STORAGE_KEY_CUSTOM_DISHES, JSON.stringify(customDishes));
        } catch (e) {
            console.warn('Nepavyko išsaugoti nuosavų patiekalų:', e);
        }
    }

    function registerCustomDishesInNutritionDb() {
        if (!Array.isArray(customDishes)) return;
        for (const cd of customDishes) {
            const key = cleanDishNameForCompare(cd.name);
            if (key) {
                DISH_NUTRITION_DB[key] = {
                    kcal: Number(cd.nutrition?.kcal) || 0,
                    protein: Number(cd.nutrition?.protein) || 0,
                    fat: Number(cd.nutrition?.fat) || 0,
                    carbs: Number(cd.nutrition?.carbs) || 0,
                    fiber: Number(cd.nutrition?.fiber) || 0
                };
            }
        }
    }

    function loadMenuFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_MENU) || localStorage.getItem('mokyklos_mitybos_gidas_menu_v1');
            if (!raw) {
                // Pagal nutylėjimą iš karto užpildome tikrąjį mokyklos valgyklos 5 dienų meniu
                const initial = JSON.parse(JSON.stringify(SAMPLE_SCHOOL_MENU));
                saveMenuToStorageDirect(initial);
                return initial;
            }
            const parsed = JSON.parse(raw);
            const isOldSample = parsed.pirmadienis && typeof parsed.pirmadienis.sriuba === 'string' && parsed.pirmadienis.sriuba.includes('moliūg');
            let hasAnyDish = false;
            for (const day of DAYS_CONFIG) {
                if (parsed[day.id]) {
                    for (const f of DISH_FIELDS) {
                        if ((parsed[day.id][f.key] || '').trim().length > 0) {
                            hasAnyDish = true;
                            break;
                        }
                    }
                }
            }
            if (isOldSample || !hasAnyDish) {
                const initial = JSON.parse(JSON.stringify(SAMPLE_SCHOOL_MENU));
                saveMenuToStorageDirect(initial);
                return initial;
            }

            const base = createEmptyMenu();
            for (const day of DAYS_CONFIG) {
                if (parsed[day.id] && typeof parsed[day.id] === 'object') {
                    for (const f of DISH_FIELDS) {
                        base[day.id][f.key] = String(parsed[day.id][f.key] || '');
                    }
                    base[day.id].pilnasTekstas = String(parsed[day.id].pilnasTekstas || '');
                }
            }
            migrateMondayMenu(base);
            return base;
        } catch (e) {
            const initial = JSON.parse(JSON.stringify(SAMPLE_SCHOOL_MENU));
            saveMenuToStorageDirect(initial);
            return initial;
        }
    }

    // Pirmadienio meniu atnaujinimas jau išsaugotiems naršyklės duomenims
    function migrateMondayMenu(menu) {
        const mon = menu && menu.pirmadienis;
        if (!mon) return;
        const renames = {
            'Vištienos troškinys su daržovėmis (150 g)': 'Vištienos troškinys (120 g)',
            'Ryžių plovas su vištiena (200 g)': 'Ryžių plovas su vištiena (150 g)',
            'Ryžių plovas su daržovėmis (230 g)': 'Ryžių plovas su daržovėmis (200 g)',
            'Sklindžiai su varške (180 g)': 'Sklindžiai su varške (150 g)'
        };
        const removed = [
            'Šaltibarščiai (150 g)',
            'Vištienos kukuliai su padažu (160 g)',
            'Stalo vanduo su citrina',
            'Grynas stalo vanduo'
        ];
        for (const key of ['sriuba', 'pagrindinis', 'gerimas']) {
            const items = String(mon[key] || '')
                .split(/\s*[+;]\s*|,\s*(?=[A-ZĄČĘĖĮŠŲŪŽ])/)
                .map((s) => s.trim())
                .filter(Boolean)
                .map((s) => renames[s] || s)
                .filter((s) => !removed.includes(s));
            mon[key] = items.join(', ');
        }

        // Antradienis perkeltas iš naujo pagal lapą 1-2 – seną išsaugotą antradienį pakeičiame vieną kartą
        const TUESDAY_RESET_FLAG = 'mokyklos_mitybos_gidas_tuesday_reset_v1';
        try {
            if (!localStorage.getItem(TUESDAY_RESET_FLAG)) {
                menu.antradienis = JSON.parse(JSON.stringify(SAMPLE_SCHOOL_MENU.antradienis));
                localStorage.setItem(TUESDAY_RESET_FLAG, '1');
            }
        } catch (e) { /* ignore */ }

        // Antradienio porcijų pataisymai jau išsaugotiems duomenims
        const tue = menu.antradienis;
        if (tue) {
            const tueRenames = {
                'Troškinta kiauliena su morkomis ir salierais (130 g)': 'Troškinta kiauliena su morkomis ir salierais (100 g)',
                'Kiaulienos šnicelis (110 g)': 'Kiaulienos šnicelis (90 g)'
            };
            tue.pagrindinis = String(tue.pagrindinis || '')
                .split(/\s*[+;]\s*|,\s*(?=[A-ZĄČĘĖĮŠŲŪŽ])/)
                .map((s) => s.trim())
                .filter(Boolean)
                .map((s) => tueRenames[s] || s)
                .join(', ');
        }
    }

    function saveMenuToStorageDirect(menu) {
        try {
            localStorage.setItem(STORAGE_KEY_MENU, JSON.stringify(menu));
        } catch (e) {
            // ignore
        }
    }

    function saveMenuToStorage() {
        try {
            localStorage.setItem(STORAGE_KEY_MENU, JSON.stringify(currentMenu));
            const statusText = document.getElementById('saveStatusText');
            if (statusText) {
                const now = new Date();
                const timeStr = now.toLocaleTimeString('lt-LT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                statusText.textContent = `Išsaugota naršyklėje (${timeStr})`;
            }
        } catch (e) {
            console.warn('Nepavyko išsaugoti localStorage:', e);
        }
    }

    function loadAnalysisFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_ANALYSIS);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function saveAnalysisToStorage(record) {
        try {
            if (!record) {
                localStorage.removeItem(STORAGE_KEY_ANALYSIS);
            } else {
                localStorage.setItem(STORAGE_KEY_ANALYSIS, JSON.stringify(record));
            }
        } catch (e) {
            console.warn('Nepavyko išsaugoti analizės rezultatų:', e);
        }
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function showToast(message) {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 3400);
    }

    function countDayFilledFields(dayId) {
        const d = currentMenu[dayId];
        if (!d) return 0;
        let count = 0;
        for (const f of DISH_FIELDS) {
            if ((d[f.key] || '').trim().length > 0) count++;
        }
        if ((d.pilnasTekstas || '').trim().length > 0) count++;
        return count;
    }

    function isAnyMenuEntered() {
        return DAYS_CONFIG.some((d) => countDayFilledFields(d.id) > 0);
    }

    // Maistinių verčių duomenų bazė (pagal Lietuvos mokyklų valgyklų receptūras ir SAM normatyvus)
    const DISH_NUTRITION_DB = {
        // SRIUBOS (150 g porcija)
        'burokėlių sriuba': { kcal: 65, protein: 2.1, fat: 2.5, carbs: 8.5, fiber: 2.4 },
        'žiedinių kopūstų sriuba': { kcal: 55, protein: 2.0, fat: 2.2, carbs: 7.0, fiber: 2.3 },
        'pupelių sriuba': { kcal: 95, protein: 5.2, fat: 2.8, carbs: 13.0, fiber: 4.2 },
        'avinžirnių sriuba su žolelėmis': { kcal: 90, protein: 4.8, fat: 2.4, carbs: 12.8, fiber: 3.9 },
        'avinžirnių sriuba': { kcal: 90, protein: 4.8, fat: 2.4, carbs: 12.8, fiber: 3.9 },
        'daržovių sriuba su makaronais': { kcal: 72, protein: 2.5, fat: 2.1, carbs: 11.2, fiber: 2.0 },
        'daržovių sriuba': { kcal: 55, protein: 1.8, fat: 2.0, carbs: 7.5, fiber: 2.2 },
        'šaltibarščiai': { kcal: 135, protein: 6.5, fat: 7.5, carbs: 10.5, fiber: 1.8 },
        'vištienos sultinys su makaronais': { kcal: 85, protein: 4.5, fat: 3.0, carbs: 10.0, fiber: 0.8 },
        'šviežių kopūstų sriuba': { kcal: 50, protein: 1.8, fat: 2.0, carbs: 6.5, fiber: 2.2 },
        'žirnių sriuba': { kcal: 98, protein: 5.4, fat: 2.6, carbs: 13.5, fiber: 4.0 },

        // KARŠTI PATIEKALAI
        'vištienos troškinys su daržovėmis': { kcal: 195, protein: 24.5, fat: 7.2, carbs: 8.1, fiber: 2.2 },
        'vištienos troškinys': { kcal: 160, protein: 21.0, fat: 6.5, carbs: 4.0, fiber: 0.8 },      // 120 g
        'ryžių plovas su vištiena': { kcal: 233, protein: 15.8, fat: 7.1, carbs: 26.3, fiber: 1.5 }, // 150 g
        'ryžių plovas su daržovėmis': { kcal: 226, protein: 4.8, fat: 7.0, carbs: 36.5, fiber: 3.9 }, // 200 g
        'sklindžiai su varške': { kcal: 300, protein: 15.4, fat: 10.0, carbs: 36.7, fiber: 1.5 },   // 150 g
        'vištienos kukuliai su padažu': { kcal: 245, protein: 23.0, fat: 11.5, carbs: 12.0, fiber: 1.5 },
        'troškinta kiauliena su morkomis ir salierais': { kcal: 177, protein: 16.9, fat: 10.4, carbs: 4.0, fiber: 1.4 }, // 100 g
        'jautienos-kiaulienos maltinukas': { kcal: 255, protein: 19.5, fat: 16.0, carbs: 7.5, fiber: 0.8 },
        'kiaulienos šnicelis': { kcal: 229, protein: 17.2, fat: 14.3, carbs: 8.6, fiber: 0.6 }, // 90 g
        'lietiniai su kiaulienos įdaru': { kcal: 365, protein: 17.5, fat: 16.2, carbs: 37.0, fiber: 1.5 },
        'kepti varškėčiai': { kcal: 295, protein: 19.0, fat: 11.5, carbs: 28.0, fiber: 1.2 },
        'orkaitėje kepti varškėčiai': { kcal: 280, protein: 20.5, fat: 9.8, carbs: 27.5, fiber: 1.2 },
        'pupelių, salierų ir morkų troškinys': { kcal: 160, protein: 9.2, fat: 4.5, carbs: 21.0, fiber: 6.8 },
        'troškinta kalakutiena su brokolių padažu': { kcal: 185, protein: 25.0, fat: 6.8, carbs: 6.0, fiber: 2.0 },
        'kepta vištienos šlaunelių mėsa': { kcal: 240, protein: 23.5, fat: 15.0, carbs: 1.2, fiber: 0.2 },
        'kalakutienos maltinukas': { kcal: 215, protein: 21.0, fat: 11.5, carbs: 6.8, fiber: 0.7 },
        'avinžirnių troškinys su daržovėmis': { kcal: 175, protein: 8.8, fat: 5.2, carbs: 23.5, fiber: 6.2 },
        'jautienos-kiaulienos kukulis su raugintų daržovių padažu': { kcal: 235, protein: 20.0, fat: 13.5, carbs: 8.5, fiber: 1.6 },
        'kiaulienos nugarinės kepsnys': { kcal: 265, protein: 26.5, fat: 16.0, carbs: 1.5, fiber: 0.2 },
        'kiaulienos guliašas': { kcal: 240, protein: 22.5, fat: 14.5, carbs: 5.5, fiber: 1.2 },
        'lazanija su daržovėmis': { kcal: 330, protein: 14.0, fat: 12.5, carbs: 39.5, fiber: 4.2 },
        'varškės apkepas su razinomis': { kcal: 340, protein: 22.0, fat: 12.0, carbs: 35.0, fiber: 1.9 },
        'vanilinis varškės apkepas': { kcal: 390, protein: 25.5, fat: 14.0, carbs: 41.0, fiber: 1.8 },
        'garuose kepta žuvis': { kcal: 155, protein: 26.0, fat: 4.5, carbs: 0.5, fiber: 0 },
        'orkaitėje keptas žuvies maltinukas': { kcal: 195, protein: 19.5, fat: 9.2, carbs: 8.0, fiber: 0.6 },
        'įdaryta paprika su ryžiais ir sūriu': { kcal: 220, protein: 8.5, fat: 9.8, carbs: 24.5, fiber: 3.2 },
        'keptas kiaulienos kotletas': { kcal: 260, protein: 19.0, fat: 17.0, carbs: 7.0, fiber: 0.6 },
        'vištienos filė kepsnys su sūriu': { kcal: 265, protein: 28.0, fat: 14.0, carbs: 4.0, fiber: 0.3 },
        'virtas kiaušinis': { kcal: 78, protein: 6.5, fat: 5.3, carbs: 0.5, fiber: 0 },
        'keptas kiaušinis': { kcal: 110, protein: 7.5, fat: 8.5, carbs: 0.6, fiber: 0 },
        'cepelinai su mėsa': { kcal: 420, protein: 16.0, fat: 18.0, carbs: 48.0, fiber: 3.0 },
        'sumuštinis su sūriu ir kumpiu': { kcal: 260, protein: 13.5, fat: 11.0, carbs: 26.5, fiber: 2.2 },

        // GARNYRAI (100 g)
        'virti grikiai': { kcal: 115, protein: 4.2, fat: 1.1, carbs: 22.5, fiber: 3.8 },
        'grikiai': { kcal: 115, protein: 4.2, fat: 1.1, carbs: 22.5, fiber: 3.8 },
        'virti ryžiai': { kcal: 130, protein: 2.7, fat: 0.3, carbs: 28.2, fiber: 0.6 },
        'ryžiai': { kcal: 130, protein: 2.7, fat: 0.3, carbs: 28.2, fiber: 0.6 },
        'virtos bulvės': { kcal: 85, protein: 2.0, fat: 0.1, carbs: 19.0, fiber: 1.8 },
        'bulvių košė': { kcal: 105, protein: 2.2, fat: 3.5, carbs: 16.5, fiber: 1.5 },
        'makaronai': { kcal: 145, protein: 5.0, fat: 1.2, carbs: 28.5, fiber: 1.8 },
        'keptos bulvės': { kcal: 140, protein: 2.5, fat: 5.5, carbs: 21.0, fiber: 2.2 },

        // SALOTOS (100 g)
        'pekino, morkų ir agurkų salotos': { kcal: 45, protein: 1.2, fat: 2.1, carbs: 5.5, fiber: 2.6 },
        'pekino kopūstų, paprikų ir agurkų salotos': { kcal: 44, protein: 1.3, fat: 2.0, carbs: 5.5, fiber: 2.5 },
        'pekinas - paprika - agurkas salot.': { kcal: 44, protein: 1.3, fat: 2.0, carbs: 5.5, fiber: 2.5 },
        'burokėlių salotos': { kcal: 58, protein: 1.6, fat: 2.3, carbs: 8.2, fiber: 2.8 },
        'morkų salotos': { kcal: 52, protein: 1.1, fat: 2.2, carbs: 7.5, fiber: 2.9 },
        'cukinijų, agurkų ir morkų salotos': { kcal: 42, protein: 1.2, fat: 2.0, carbs: 5.2, fiber: 2.4 },
        'dienos salotos': { kcal: 50, protein: 1.4, fat: 2.5, carbs: 6.0, fiber: 2.5 },

        // GĖRIMAI (200 ml)
        'stalo vanduo, paskanintas apelsinu': { kcal: 4, protein: 0.1, fat: 0, carbs: 1.0, fiber: 0.2 },
        'stalo vanduo su agurku': { kcal: 3, protein: 0.1, fat: 0, carbs: 0.6, fiber: 0.1 },
        'stalo vanduo su uogomis': { kcal: 5, protein: 0.1, fat: 0, carbs: 1.2, fiber: 0.2 },
        'stalo vanduo su citrina': { kcal: 3, protein: 0.1, fat: 0, carbs: 0.8, fiber: 0.1 },
        'stalo vanduo su mėta': { kcal: 2, protein: 0, fat: 0, carbs: 0.4, fiber: 0.1 },
        'vanduo': { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 },
        'saldus uogų kompotas': { kcal: 75, protein: 0.3, fat: 0.1, carbs: 18.0, fiber: 0.5 },
        'saldi kakava': { kcal: 140, protein: 5.2, fat: 4.5, carbs: 19.5, fiber: 1.2 },
        'arbata su cukrumi': { kcal: 45, protein: 0, fat: 0, carbs: 11.0, fiber: 0 },
        'nesaldinta arbata': { kcal: 2, protein: 0.1, fat: 0, carbs: 0.4, fiber: 0 },

        // PRIEDAI IR DESERTAI
        'ruginė duona (20 g)': { kcal: 48, protein: 1.5, fat: 0.3, carbs: 9.8, fiber: 1.8 },
        'ruginė duona': { kcal: 48, protein: 1.5, fat: 0.3, carbs: 9.8, fiber: 1.8 },
        'duona': { kcal: 96, protein: 3.0, fat: 0.6, carbs: 19.6, fiber: 3.6 },          // 40 g
        'varškėtis': { kcal: 295, protein: 19.0, fat: 11.5, carbs: 28.0, fiber: 1.2 },   // 130 g
        'grietinė (50 g)': { kcal: 105, protein: 1.3, fat: 10.0, carbs: 1.8, fiber: 0 },
        'grietinė': { kcal: 105, protein: 1.3, fat: 10.0, carbs: 1.8, fiber: 0 },
        'trintos uogos (50 g)': { kcal: 35, protein: 0.5, fat: 0.2, carbs: 7.5, fiber: 1.8 },
        'trintos uogos': { kcal: 35, protein: 0.5, fat: 0.2, carbs: 7.5, fiber: 1.8 },
        'obuolys': { kcal: 65, protein: 0.4, fat: 0.2, carbs: 16.0, fiber: 3.0 },
        'kriaušė': { kcal: 70, protein: 0.5, fat: 0.2, carbs: 17.5, fiber: 3.8 }
    };

    function estimateDishNutrition(rawText) {
        if (!rawText || !rawText.trim()) {
            return { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
        }
        const cleaned = rawText
            .toLowerCase()
            .replace(/\(\s*\d+\s*g\s*\)/g, '')
            .replace(/\(\s*\d+\s*ml\s*\)/g, '')
            .replace(/\b\d+\s*g\b/g, '')
            .trim();

        if (DISH_NUTRITION_DB[cleaned]) {
            return { ...DISH_NUTRITION_DB[cleaned] };
        }

        for (const [key, val] of Object.entries(DISH_NUTRITION_DB)) {
            if (cleaned.includes(key) || key.includes(cleaned)) {
                return { ...val };
            }
        }

        if (/(kiaušin)/.test(cleaned)) return { kcal: 85, protein: 7.0, fat: 6.0, carbs: 0.5, fiber: 0 };
        if (/(žuvis|žuv|lašiš|lydek|menk)/.test(cleaned)) return { kcal: 160, protein: 24.0, fat: 5.0, carbs: 1.0, fiber: 0 };
        if (/(višt|kalakut|paukšt)/.test(cleaned)) return { kcal: 190, protein: 24.0, fat: 8.0, carbs: 3.0, fiber: 0.5 };
        if (/(kiaul|jaut|kotlet|kepsn|šnicel|maltinuk|guliaš)/.test(cleaned)) return { kcal: 250, protein: 22.0, fat: 15.0, carbs: 6.0, fiber: 0.8 };
        if (/(varšk|sūrel|apkep)/.test(cleaned)) return { kcal: 240, protein: 19.0, fat: 10.0, carbs: 20.0, fiber: 1.2 };
        if (/(sūr)/.test(cleaned)) return { kcal: 120, protein: 8.0, fat: 9.5, carbs: 0.5, fiber: 0 };
        if (/(grik)/.test(cleaned)) return { kcal: 115, protein: 4.2, fat: 1.1, carbs: 22.5, fiber: 3.8 };
        if (/(ryž)/.test(cleaned)) return { kcal: 130, protein: 2.7, fat: 0.3, carbs: 28.2, fiber: 0.6 };
        if (/(bulv)/.test(cleaned)) return { kcal: 95, protein: 2.0, fat: 1.5, carbs: 18.0, fiber: 1.8 };
        if (/(makaron)/.test(cleaned)) return { kcal: 145, protein: 5.0, fat: 1.2, carbs: 28.5, fiber: 1.8 };
        if (/(salot|kopūst|agurk|mork|burok|daržov|paprik|pomidor|cukinij)/.test(cleaned)) return { kcal: 48, protein: 1.3, fat: 2.2, carbs: 5.8, fiber: 2.6 };
        if (/(sriub|baršč|sultin)/.test(cleaned)) return { kcal: 70, protein: 2.8, fat: 2.4, carbs: 9.0, fiber: 2.2 };
        if (/(duon)/.test(cleaned)) return { kcal: 48, protein: 1.5, fat: 0.3, carbs: 9.8, fiber: 1.8 };
        if (/(vand|arbat)/.test(cleaned)) return { kcal: 3, protein: 0.1, fat: 0, carbs: 0.8, fiber: 0.1 };
        if (/(kompot|sult|kakav|gėrim)/.test(cleaned)) return { kcal: 85, protein: 0.5, fat: 0.2, carbs: 20.0, fiber: 0.3 };
        if (/(uog|obuol|kriauš|vaisi)/.test(cleaned)) return { kcal: 50, protein: 0.5, fat: 0.2, carbs: 12.0, fiber: 2.2 };

        return { kcal: 60, protein: 2.0, fat: 1.5, carbs: 9.0, fiber: 1.0 };
    }

    function calculateDayNutrition(dayId) {
        const d = currentMenu[dayId] || {};
        let kcal = 0;
        let protein = 0;
        let fat = 0;
        let carbs = 0;
        let fiber = 0;
        let filledCount = 0;

        for (const f of DISH_FIELDS) {
            const rawVal = (d[f.key] || '').trim();
            if (rawVal) {
                filledCount++;
                const subDishes = splitDishList(rawVal);
                if (subDishes.length === 0) {
                    const nut = estimateDishNutrition(rawVal);
                    kcal += nut.kcal;
                    protein += nut.protein;
                    fat += nut.fat;
                    carbs += nut.carbs;
                    fiber += nut.fiber;
                } else {
                    for (const sub of subDishes) {
                        const nut = estimateDishNutrition(sub);
                        kcal += nut.kcal;
                        protein += nut.protein;
                        fat += nut.fat;
                        carbs += nut.carbs;
                        fiber += nut.fiber;
                    }
                }
            }
        }

        const tips = [];
        if (filledCount === 0) {
            tips.push({
                type: 'neutral',
                icon: 'ℹ️',
                text: 'Diena dar neužpildyta. Pasirinkite patiekalus iš meniu viršuje.'
            });
            return { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, filledCount: 0, tips };
        }

        // 1. Baltymų analizė
        if (protein >= 25 && protein <= 40) {
            tips.push({
                type: 'good',
                icon: '🥩',
                text: `Puikus baltymų kiekis (${protein.toFixed(1)} g)! Visiškai atitinka paauglio pietų normą (25–35 g) ir užtikrina sotumą.`
            });
        } else if (protein > 40) {
            tips.push({
                type: 'good',
                icon: '🥩',
                text: `Labai gausu baltymų (${protein.toFixed(1)} g) – ypač tinka sportuojantiems ir aktyviems mokiniams.`
            });
        } else if (protein >= 18) {
            tips.push({
                type: 'neutral',
                icon: '🥩',
                text: `Baltymų kiekis vidutinis (${protein.toFixed(1)} g). Rekomenduojama pietums 25–35 g (galite papildyti varške, mėsa, žuvimi ar ankštiniais).`
            });
        } else {
            tips.push({
                type: 'warning',
                icon: '⚠️',
                text: `Trūksta baltymų (tik ${protein.toFixed(1)} g iš rekomenduojamų 25–35 g). Rekomenduojama pasirinkti sotesnį pagrindinį patiekalą.`
            });
        }

        // 2. Daržovių ir salotų analizė
        const salotosVal = (d.salotos || '').trim();
        if (salotosVal) {
            tips.push({
                type: 'good',
                icon: '🥗',
                text: `Puiku! Įtrauktos daržovės / salotos aprūpina organizmą vitaminais ir mineralais.`
            });
        } else {
            tips.push({
                type: 'warning',
                icon: '⚠️',
                text: `Trūksta šviežių daržovių! Šią dieną neįtrauktos salotos. Sveikoje lėkštėje daržovės turėtų sudaryti pusę porcijos.`
            });
        }

        // 3. Skaidulinių medžiagų analizė
        if (fiber >= 8) {
            tips.push({
                type: 'good',
                icon: '🥦',
                text: `Gausu skaidulų (${fiber.toFixed(1)} g)! Tai skatina sveiką virškinimą ir suteikia tolygią energiją be mieguistumo.`
            });
        } else if (fiber >= 5) {
            tips.push({
                type: 'neutral',
                icon: '🌾',
                text: `Skaidulų kiekis (${fiber.toFixed(1)} g) vidutinis. Norėdami daugiau skaidulų, rinkitės grikius, ankštinius arba ruginę duoną.`
            });
        } else {
            tips.push({
                type: 'warning',
                icon: '⚠️',
                text: `Trūksta skaidulinių medžiagų (tik ${fiber.toFixed(1)} g iš rekomenduojamų 8–12 g). Verta pridėti ruginės duonos (20 g) arba grikių.`
            });
        }

        // 4. Sriubos pasirinkimo analizė
        const sriubaVal = (d.sriuba || '').trim();
        if (sriubaVal) {
            tips.push({
                type: 'good',
                icon: '🍲',
                text: `Pasirinkta sriuba: suteikia šilto skysčio, lengvai virškinamų daržovių bei skaidulų.`
            });
        } else {
            tips.push({
                type: 'neutral',
                icon: '🍲',
                text: `Pietūs be sriubos – sriuba pasirenkama pagal norą; jei jaučiatės alkani, galite pridėti sriubą viršuje.`
            });
        }

        // 5. Gėrimo ir cukraus analizė
        const gerimasVal = (d.gerimas || '').toLowerCase();
        if (gerimasVal.includes('vand') || gerimasVal.includes('nesald')) {
            tips.push({
                type: 'good',
                icon: '💧',
                text: `Geriausias pasirinkimas: stalo vanduo be pridėtinio cukraus padeda susikaupti pamokose.`
            });
        } else if (gerimasVal.includes('sald') || gerimasVal.includes('kompot') || gerimasVal.includes('kakav')) {
            tips.push({
                type: 'warning',
                icon: '🥛',
                text: `Patarimas: saldintus gėrimus / kompotus rekomenduojama keisti stalo vandeniu su citrina, apelsinu ar mėta.`
            });
        } else if (!gerimasVal) {
            tips.push({
                type: 'neutral',
                icon: '💧',
                text: `Nepamirškite stalo vandens stiklinės po valgio.`
            });
        }

        // 6. Kalorijų balansas
        if (kcal >= 600 && kcal <= 850) {
            tips.push({
                type: 'good',
                icon: '🔥',
                text: `Subalansuotas kaloringumas (~${Math.round(kcal)} kcal) – atitinka 30–35% rekomenduojamos 14–16 m. paauglio paros normos.`
            });
        } else if (kcal > 850) {
            tips.push({
                type: 'neutral',
                icon: '⚖️',
                text: `Pietūs gana kaloringi (~${Math.round(kcal)} kcal) dėl gausesnio pasirinkimo. Tinka aktyvią, sportišką dieną.`
            });
        } else if (kcal > 0) {
            tips.push({
                type: 'neutral',
                icon: '🍎',
                text: `Pietų porcija lengvesnė (~${Math.round(kcal)} kcal). Aktyvią dieną galima papildyti sriuba ar vaisiumi.`
            });
        }

        return { kcal, protein, fat, carbs, fiber, filledCount, tips };
    }

    function updateDayNutritionInDom(dayId) {
        const nut = calculateDayNutrition(dayId);

        const kcalPill = document.getElementById(`kcal-pill-${dayId}`);
        if (kcalPill) kcalPill.textContent = `🔥 ~${Math.round(nut.kcal)} kcal`;

        const proteinEl = document.getElementById(`protein-${dayId}`);
        if (proteinEl) proteinEl.textContent = `${nut.protein.toFixed(1)} g`;

        const fatEl = document.getElementById(`fat-${dayId}`);
        if (fatEl) fatEl.textContent = `${nut.fat.toFixed(1)} g`;

        const carbsEl = document.getElementById(`carbs-${dayId}`);
        if (carbsEl) carbsEl.textContent = `${nut.carbs.toFixed(1)} g`;

        const fiberEl = document.getElementById(`fiber-${dayId}`);
        if (fiberEl) fiberEl.textContent = `${nut.fiber.toFixed(1)} g`;

        const tipsList = document.getElementById(`tips-list-${dayId}`);
        if (tipsList) {
            tipsList.innerHTML = nut.tips.map((t) => `
                <div class="tip-item tip-${t.type}">
                    <span aria-hidden="true">${t.icon}</span>
                    <span>${escapeHtml(t.text)}</span>
                </div>
            `).join('');
        }
        window.dispatchEvent(new CustomEvent('canteen:updated', { detail: { dayId } }));
    }

    function updateWeeklyNutritionInDom() {
        let totalKcal = 0;
        let totalProtein = 0;
        let totalFat = 0;
        let totalCarbs = 0;
        let totalFiber = 0;
        let activeDays = 0;

        for (const day of DAYS_CONFIG) {
            const nut = calculateDayNutrition(day.id);
            if (nut.filledCount > 0) {
                activeDays++;
                totalKcal += nut.kcal;
                totalProtein += nut.protein;
                totalFat += nut.fat;
                totalCarbs += nut.carbs;
                totalFiber += nut.fiber;
            }
        }

        const avgKcal = activeDays > 0 ? Math.round(totalKcal / activeDays) : 0;
        const avgProtein = activeDays > 0 ? (totalProtein / activeDays).toFixed(1) : '0';
        const avgFat = activeDays > 0 ? (totalFat / activeDays).toFixed(1) : '0';
        const avgCarbs = activeDays > 0 ? (totalCarbs / activeDays).toFixed(1) : '0';
        const avgFiber = activeDays > 0 ? (totalFiber / activeDays).toFixed(1) : '0';

        const avgKcalEl = document.getElementById('weeklyAvgKcal');
        if (avgKcalEl) avgKcalEl.textContent = `${avgKcal} kcal`;

        const avgProtEl = document.getElementById('weeklyAvgProtein');
        if (avgProtEl) avgProtEl.textContent = `${avgProtein} g`;

        const avgFatEl = document.getElementById('weeklyAvgFat');
        if (avgFatEl) avgFatEl.textContent = `${avgFat} g`;

        const avgCarbsEl = document.getElementById('weeklyAvgCarbs');
        if (avgCarbsEl) avgCarbsEl.textContent = `${avgCarbs} g`;

        const avgFiberEl = document.getElementById('weeklyAvgFiber');
        if (avgFiberEl) avgFiberEl.textContent = `${avgFiber} g`;

        const adviceTextEl = document.getElementById('weeklyAdviceText');
        if (adviceTextEl) {
            if (activeDays === 0) {
                adviceTextEl.textContent = 'Užpildykite bent vienos dienos pietų patiekalus, kad pamatytumėte savaitės suvestinę.';
            } else {
                let summaryAdvice = `Savaitės vidurkis: <strong>${avgProtein} g baltymų</strong> ir <strong>${avgFiber} g skaidulų</strong> per pietus. `;
                if (parseFloat(avgProtein) >= 25) {
                    summaryAdvice += '✅ Baltymų balansas per visą savaitę yra labai geras. ';
                } else {
                    summaryAdvice += '⚠️ Savaitės meniu rekomenduojama padidinti baltymų kiekį. ';
                }
                if (parseFloat(avgFiber) >= 8) {
                    summaryAdvice += '🥦 Skaidulinių medžiagų pakanka visiems 5 dienų pietums. ';
                } else {
                    summaryAdvice += '💡 Trūksta skaidulų – dažniau rinkitės grikius, ankštinius ir ruginę duoną. ';
                }
                adviceTextEl.innerHTML = summaryAdvice;
            }
        }
    }

    // Patiekalų sąrašo skaidymas: „+“, „;“ arba kablelis, po kurio prasideda naujas patiekalas (didžioji raidė).
    // Taip „Pekino, morkų ir agurkų salotos“ lieka vienu patiekalu.
    function splitDishList(str) {
        return String(str || '')
            .split(/\s*[+;]\s*|,\s*(?=[A-ZĄČĘĖĮŠŲŪŽ])/)
            .map((s) => s.trim())
            .filter(Boolean);
    }

    function cleanDishNameForCompare(name) {
        return String(name || '')
            .toLowerCase()
            .replace(/\(\s*[^)]+\s*\)/g, '')
            .replace(/^(virti|virtos|virto)\s+/gi, '')
            .trim();
    }

    function isValueSelected(currentVal, targetVal) {
        if (!currentVal || !targetVal) return false;
        const targetClean = cleanDishNameForCompare(targetVal);
        if (!targetClean) return false;
        const items = splitDishList(currentVal)
            .map(cleanDishNameForCompare)
            .filter(Boolean);
        return items.some((item) => item === targetClean);
    }

    function renderDaysCards() {
        const container = document.getElementById('daysCardsContainer');
        if (!container) return;

        registerCustomDishesInNutritionDb();

        container.innerHTML = DAYS_CONFIG.map((day) => {
            const dayData = currentMenu[day.id] || {};
            const schoolOpts = REAL_SCHOOL_CONFIG[day.id] || { code: '', sriubos: [], pagrindiniai: [], garnyrai: [], salotos: [], priedai: [], gerimai: [] };

            const dayCustomDishes = customDishes.filter((cd) => cd.dayId === 'visos' || cd.dayId === day.id);

            const fieldsHtml = DISH_FIELDS.map((field) => {
                const inputId = `input-${day.id}-${field.key}`;
                const val = escapeHtml(dayData[field.key] || '');
                return `
                    <div class="field-item">
                        <label class="field-label" for="${inputId}">
                            <span aria-hidden="true">${field.icon}</span>
                            <span>${field.label}</span>
                        </label>
                        <textarea
                            id="${inputId}"
                            class="form-input day-field-input"
                            data-day="${day.id}"
                            data-field="${field.key}"
                            rows="1"
                            placeholder="${escapeHtml(field.placeholder)}"
                        >${val}</textarea>
                    </div>
                `;
            }).join('');

            const renderCategoryChips = (catKey, targetField, groupLabel, defaultList) => {
                const customs = dayCustomDishes.filter((cd) => cd.category === catKey);
                const currentVal = dayData[targetField] || '';
                return `
                    <div class="canteen-chip-group">
                        <span class="canteen-group-label">${groupLabel}</span>
                        <div class="canteen-chips-list">
                            ${defaultList.map((p) => {
                                const isSel = isValueSelected(currentVal, p);
                                return `<button type="button" class="canteen-chip ${isSel ? 'active' : ''}" data-day="${day.id}" data-target="${targetField}" data-val="${escapeHtml(p)}" title="Paspauskite, kad pasirinktumėte arba atšauktumėte">${escapeHtml(p)}</button>`;
                            }).join('')}
                            ${customs.map((cd) => {
                                const isSel = isValueSelected(currentVal, cd.name);
                                return `
                                    <button type="button" class="canteen-chip canteen-chip-custom ${isSel ? 'active' : ''}" data-day="${day.id}" data-target="${targetField}" data-val="${escapeHtml(cd.name)}" title="Nuosavas patiekalas: ${escapeHtml(cd.name)} (paspauskite norėdami pasirinkti / atšaukti)">
                                        <span class="custom-dish-star" aria-hidden="true">⭐</span>
                                        <span class="custom-dish-name">${escapeHtml(cd.name)}</span>
                                        <span class="custom-dish-del-btn" data-delete-custom-id="${cd.id}" title="Pašalinti šį nuosavą patiekalą iš sąrašo" aria-label="Pašalinti">✕</span>
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            };

            const defaultDrinks = [
                'Stalo vanduo, paskanintas apelsinu',
                'Stalo vanduo su citrina',
                'Grynas stalo vanduo'
            ];

            const canteenSelectionHtml = `
                <div class="day-canteen-selection">
                    <div class="canteen-selection-header">
                        <span class="canteen-sheet-tag">📄 Meniu lapas ${escapeHtml(schoolOpts.code)}</span>
                        <span class="canteen-selection-title">Mokyklos valgyklos patiekalų pasirinkimas (paspauskite norimą pridėti arba pašalinti):</span>
                    </div>
                    <div class="canteen-chips-container">
                        ${renderCategoryChips('sriuba', 'sriuba', '🍲 Sriubos (pasirinktinai):', schoolOpts.sriubos || [])}
                        ${renderCategoryChips('pagrindinis', 'pagrindinis', '🍽️ Karšti patiekalai (galite pasirinkti kelis):', schoolOpts.pagrindiniai || [])}
                        ${renderCategoryChips('garnyras', 'garnyras', '🌾 Garnyrai:', schoolOpts.garnyrai || [])}
                        ${renderCategoryChips('salotos', 'salotos', '🥗 Salotos:', schoolOpts.salotos || [])}
                        ${renderCategoryChips('desertas', 'desertas', '🍎 Priedai ir desertai:', schoolOpts.priedai || [])}
                        ${renderCategoryChips('gerimas', 'gerimas', '🥛 Gėrimai:', schoolOpts.gerimai || defaultDrinks)}
                    </div>
                </div>
            `;

            return `
                <article class="day-card" id="card-${day.id}">
                    <div class="day-card-header">
                        <div class="day-title-wrap">
                            <span class="day-number-badge">${day.number}</span>
                            <div>
                                <h3 class="day-card-title">${day.name}</h3>
                            </div>
                            <span class="day-filled-badge" id="badge-${day.id}">Neužpildyta</span>
                        </div>
                        <div class="day-header-actions">
                            <button type="button" class="btn-day-action btn-day-add-custom" data-action="add-custom-dish" data-day="${day.id}" title="Pridėti savo patiekalą ${day.acc} meniu">
                                ➕ Pridėti patiekalą
                            </button>
                            <button type="button" class="btn-day-action btn-day-clear" data-action="clear-day" data-day="${day.id}" title="Išvalyti tik ${day.acc} laukus">
                                🗑️ Išvalyti dieną
                            </button>
                        </div>
                    </div>

                    <div class="day-card-body">
                        ${canteenSelectionHtml}

                        <div class="plate-section-title">🍽️ Tavo lėkštė šiandien <span>(galite ir patys įrašyti / pataisyti)</span></div>
                        <div class="fields-grid-6">
                            ${fieldsHtml}
                        </div>

                        <!-- MAISTINIŲ MEDŽIAGŲ IR PATARIMŲ PANELĖ -->
                        <div class="day-nutrition-panel" id="nutrition-panel-${day.id}">
                            <div class="nutrition-header">
                                <div class="nutrition-title-wrap">
                                    <span class="nutrition-icon" aria-hidden="true">⚡</span>
                                    <strong>Šios dienos maistinė vertė ir balansas:</strong>
                                </div>
                                <span class="nutrition-pill-kcal" id="kcal-pill-${day.id}">🔥 ~0 kcal</span>
                            </div>
                            
                            <div class="nutrition-macros-grid">
                                <div class="macro-card macro-protein">
                                    <span class="macro-label">🥩 Baltymai</span>
                                    <span class="macro-val" id="protein-${day.id}">0 g</span>
                                    <span class="macro-target">Norma: 25–35 g</span>
                                </div>
                                <div class="macro-card macro-fat">
                                    <span class="macro-label">🥑 Riebalai</span>
                                    <span class="macro-val" id="fat-${day.id}">0 g</span>
                                    <span class="macro-target">Norma: 18–28 g</span>
                                </div>
                                <div class="macro-card macro-carbs">
                                    <span class="macro-label">🌾 Angliavandeniai</span>
                                    <span class="macro-val" id="carbs-${day.id}">0 g</span>
                                    <span class="macro-target">Norma: 80–110 g</span>
                                </div>
                                <div class="macro-card macro-fiber">
                                    <span class="macro-label">🥦 Skaidulos</span>
                                    <span class="macro-val" id="fiber-${day.id}">0 g</span>
                                    <span class="macro-target">Norma: 8–12 g</span>
                                </div>
                            </div>

                            <div class="day-tips-box" id="tips-box-${day.id}">
                                <div class="tips-box-title">💡 Mitybos patarimai šiai dienai (ko trūksta / kas gerai):</div>
                                <div class="tips-list" id="tips-list-${day.id}"></div>
                            </div>
                        </div>

                        <div class="day-card-footer-nav">
                            ${day.number > 1
                                ? `<button type="button" class="btn btn-outline btn-day-nav" data-nav-day="${DAYS_CONFIG[day.number - 2].id}">← ${DAYS_CONFIG[day.number - 2].name}</button>`
                                : '<span></span>'}
                            <span class="day-step-indicator">Diena ${day.number} iš ${DAYS_CONFIG.length}</span>
                            ${day.number < DAYS_CONFIG.length
                                ? `<button type="button" class="btn btn-primary btn-day-nav" data-nav-day="${DAYS_CONFIG[day.number].id}">${DAYS_CONFIG[day.number].name} →</button>`
                                : '<span></span>'}
                        </div>
                    </div>
                </article>
            `;
        }).join('');

        // 0. Navigacija tarp dienų kortelės apačioje
        container.querySelectorAll('[data-nav-day]').forEach((btn) => {
            btn.addEventListener('click', () => {
                setActiveDayTab(btn.getAttribute('data-nav-day'), true);
            });
        });
        container.querySelectorAll('[data-nav-action="analyze"]').forEach((btn) => {
            btn.addEventListener('click', () => analyzeWeeklyMenu());
        });

        // 1. Mygtukų (chips) paspaudimo įvykiai: multi-select ir pasirinkimo atšaukimo (toggle) palaikymas
        container.querySelectorAll('.canteen-chip:not(.canteen-chip-add-btn)').forEach((chip) => {
            chip.addEventListener('click', (e) => {
                if (e.target.closest('.custom-dish-del-btn')) return;

                const btn = e.currentTarget;
                const dayId = btn.getAttribute('data-day');
                const target = btn.getAttribute('data-target');
                const val = btn.getAttribute('data-val');

                const currentVal = (currentMenu[dayId][target] || '').trim();
                let items = currentVal
                    ? splitDishList(currentVal)
                    : [];

                const valClean = cleanDishNameForCompare(val);
                const existingIndex = items.findIndex((it) => cleanDishNameForCompare(it) === valClean);

                let actionMsg = '';
                if (existingIndex >= 0) {
                    // Jau pasirinktas -> pašaliname (toggle išjungtas)
                    items.splice(existingIndex, 1);
                    btn.classList.remove('active');
                    actionMsg = `Pašalinta: ${val}`;
                } else {
                    // Pridedame prie pasirinkimų (multi-select įjungtas)
                    items.push(val);
                    btn.classList.add('active');
                    actionMsg = `Pridėta: ${val}`;
                }

                const newVal = items.join(', ');
                currentMenu[dayId][target] = newVal;
                const input = document.getElementById(`input-${dayId}-${target}`);
                if (input) {
                    input.value = newVal;
                    autoResizeField(input);
                }

                saveMenuToStorage();
                updateDayBadgesAndCounters();
                updateDayNutritionInDom(dayId);
                updateWeeklyNutritionInDom();
                const dayObj = DAYS_CONFIG.find((d) => d.id === dayId);
                showToast(`${actionMsg} (${dayObj ? dayObj.name : dayId})`);
            });
        });

        // 2. Nuosavų patiekalų trynimo mygtukai
        container.querySelectorAll('.custom-dish-del-btn').forEach((delBtn) => {
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const dishId = delBtn.getAttribute('data-delete-custom-id');
                const dish = customDishes.find((d) => d.id === dishId);
                if (!dish) return;

                if (confirm(`Ar tikrai norite pašalinti nuosavą patiekalą „${dish.name}“?`)) {
                    customDishes = customDishes.filter((d) => d.id !== dishId);
                    saveCustomDishesToStorage();

                    for (const d of DAYS_CONFIG) {
                        const target = dish.category;
                        const currentVal = currentMenu[d.id][target] || '';
                        if (currentVal && isValueSelected(currentVal, dish.name)) {
                            let items = splitDishList(currentVal);
                            const valClean = cleanDishNameForCompare(dish.name);
                            items = items.filter((it) => cleanDishNameForCompare(it) !== valClean);
                            currentMenu[d.id][target] = items.join(', ');
                        }
                    }
                    saveMenuToStorage();
                    registerCustomDishesInNutritionDb();
                    renderDaysCards();
                    syncInputsFromMenuState();
                    showToast(`Nuosavas patiekalas „${dish.name}“ pašalintas.`);
                }
            });
        });

        // 3. Kategorijos „➕ Pridėti savo...“ mygtukas
        container.querySelectorAll('.canteen-chip-add-btn').forEach((addBtn) => {
            addBtn.addEventListener('click', (e) => {
                const dayId = addBtn.getAttribute('data-add-day');
                const cat = addBtn.getAttribute('data-add-cat');
                openCustomDishModal(dayId, cat);
            });
        });

        // 4. Viršutinis kortelės mygtukas „➕ Pridėti patiekalą“
        container.querySelectorAll('.btn-day-add-custom').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                const dayId = e.currentTarget.getAttribute('data-day');
                openCustomDishModal(dayId, 'pagrindinis');
            });
        });

        // Priskiriame įvykių klausytojus įvesties laukams
        container.querySelectorAll('.day-field-input').forEach((input) => {
            input.addEventListener('input', (e) => {
                const dayId = e.target.getAttribute('data-day');
                const fieldKey = e.target.getAttribute('data-field');
                currentMenu[dayId][fieldKey] = e.target.value;
                autoResizeField(e.target);

                document.querySelectorAll(`.canteen-chip[data-day="${dayId}"][data-target="${fieldKey}"]`).forEach((chip) => {
                    const chipVal = chip.getAttribute('data-val');
                    chip.classList.toggle('active', isValueSelected(e.target.value, chipVal));
                });

                saveMenuToStorage();
                updateDayBadgesAndCounters();
                updateDayNutritionInDom(dayId);
                updateWeeklyNutritionInDom();
            });
        });

        container.querySelectorAll('[data-action="clear-day"]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const dayId = btn.getAttribute('data-day');
                const dayObj = DAYS_CONFIG.find((d) => d.id === dayId);
                clearSingleDay(dayId);
                showToast(`${dayObj ? dayObj.name : 'Diena'} išvalyta.`);
            });
        });

        updateDayBadgesAndCounters();
        DAYS_CONFIG.forEach((d) => updateDayNutritionInDom(d.id));
        updateWeeklyNutritionInDom();
        container.querySelectorAll('.day-field-input').forEach(autoResizeField);
        applyDayTabsVisibility();
    }

    // ===== DIENŲ SKIRTUKAI (TABS) =====
    const STORAGE_KEY_ACTIVE_DAY = 'mokyklos_mitybos_gidas_active_day';
    let activeDayTab = localStorage.getItem(STORAGE_KEY_ACTIVE_DAY) || 'pirmadienis';
    if (!DAYS_CONFIG.some((d) => d.id === activeDayTab)) activeDayTab = 'pirmadienis';
    let showAllDays = false;

    function autoResizeField(el) {
        if (!el || el.tagName !== 'TEXTAREA') return;
        el.style.height = 'auto';
        el.style.height = el.scrollHeight + 2 + 'px';
    }

    function applyDayTabsVisibility() {
        DAYS_CONFIG.forEach((d) => {
            const card = document.getElementById(`card-${d.id}`);
            if (card) card.classList.toggle('hidden-day-card', !showAllDays && d.id !== activeDayTab);
        });
        document.querySelectorAll('.day-tab-btn').forEach((btn) => {
            const isActive = !showAllDays && btn.getAttribute('data-day-tab') === activeDayTab;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        document.querySelectorAll('.day-card-footer-nav').forEach((nav) => {
            nav.style.display = showAllDays ? 'none' : '';
        });
        const allBtn = document.getElementById('toggleAllDaysViewBtn');
        const allTxt = document.getElementById('allDaysBtnText');
        if (allBtn) allBtn.classList.toggle('active', showAllDays);
        if (allTxt) allTxt.textContent = showAllDays ? '📅 Po vieną dieną' : '👁️ Visos dienos';
        // textarea aukštis teisingai paskaičiuojamas tik matomoms kortelėms
        document.querySelectorAll('.day-card:not(.hidden-day-card) .day-field-input').forEach(autoResizeField);
        window.dispatchEvent(new CustomEvent('canteen:updated', { detail: { dayId: activeDayTab } }));
    }

    function setActiveDayTab(dayId, scrollToTabs) {
        activeDayTab = dayId;
        showAllDays = false;
        try { localStorage.setItem(STORAGE_KEY_ACTIVE_DAY, dayId); } catch (e) { /* ignore */ }
        applyDayTabsVisibility();
        if (scrollToTabs) {
            document.getElementById('dayTabsBar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    function initDayTabs() {
        document.querySelectorAll('.day-tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => setActiveDayTab(btn.getAttribute('data-day-tab'), false));
        });
        document.getElementById('toggleAllDaysViewBtn')?.addEventListener('click', () => {
            showAllDays = !showAllDays;
            applyDayTabsVisibility();
        });
        applyDayTabsVisibility();
    }

    function updateDayBadgesAndCounters() {
        let filledDaysCount = 0;

        for (const day of DAYS_CONFIG) {
            const count = countDayFilledFields(day.id);
            const isFilled = count > 0;
            if (isFilled) filledDaysCount++;

            const badge = document.getElementById(`badge-${day.id}`);
            if (badge) {
                badge.textContent = isFilled ? `Užpildyta (${count})` : 'Neužpildyta';
                badge.classList.toggle('is-filled', isFilled);
            }

            const pill = document.querySelector(`[data-day-pill="${day.id}"]`);
            const pillStatus = document.getElementById(`pill-status-${day.id}`);
            if (pill && pillStatus) {
                pill.classList.toggle('filled', isFilled);
                pillStatus.textContent = isFilled ? 'Užpildyta ✓' : 'Tuščia';
            }

            const tabBtn = document.querySelector(`.day-tab-btn[data-day-tab="${day.id}"]`);
            const tabBadge = document.getElementById(`tab-badge-${day.id}`);
            if (tabBtn && tabBadge) {
                tabBtn.classList.toggle('is-filled', isFilled);
                const kcal = Math.round(calculateDayNutrition(day.id).kcal);
                tabBadge.textContent = isFilled ? `✓ ~${kcal} kcal` : 'Neužpildyta';
            }
        }

        const counterEl = document.getElementById('filledDaysCounter');
        if (counterEl) {
            counterEl.textContent = `Užpildyta dienų: ${filledDaysCount} iš 5`;
        }
    }

    function syncInputsFromMenuState() {
        for (const day of DAYS_CONFIG) {
            const dayData = currentMenu[day.id] || {};
            for (const field of DISH_FIELDS) {
                const el = document.getElementById(`input-${day.id}-${field.key}`);
                if (el) {
                    el.value = dayData[field.key] || '';
                    autoResizeField(el);
                }
            }

            document.querySelectorAll(`.canteen-chip[data-day="${day.id}"]`).forEach((chip) => {
                const target = chip.getAttribute('data-target');
                const val = chip.getAttribute('data-val');
                chip.classList.toggle('active', isValueSelected(dayData[target], val));
            });

            updateDayNutritionInDom(day.id);
        }
        updateDayBadgesAndCounters();
        updateWeeklyNutritionInDom();
    }

    function clearSingleDay(dayId) {
        currentMenu[dayId] = {
            sriuba: '',
            pagrindinis: '',
            garnyras: '',
            salotos: '',
            gerimas: '',
            desertas: '',
            pilnasTekstas: ''
        };
        saveMenuToStorage();
        syncInputsFromMenuState();
    }

    function clearEntireMenu() {
        currentMenu = createEmptyMenu();
        saveMenuToStorage();
        syncInputsFromMenuState();
        showToast('Visos savaitės valgiaraštis išvalytas.');
    }

    // Išmanus vienos dienos laisvo teksto paskirstymas į 6 laukelius
    function distributeDayFullTextToFields(dayId) {
        const rawText = (currentMenu[dayId]?.pilnasTekstas || '').trim();
        if (!rawText) {
            showToast('Pirmiausia įrašykite arba įklijuokite dienos meniu į apatinį teksto lauką.');
            return;
        }

        const parts = rawText
            .split(/[\n,;•]+/)
            .map((s) => s.trim())
            .filter(Boolean);

        const extracted = {
            sriuba: '',
            pagrindinis: '',
            garnyras: '',
            salotos: '',
            gerimas: '',
            desertas: ''
        };

        for (const item of parts) {
            const lower = item.toLowerCase();
            if (!extracted.sriuba && /(sriub|sultin|baršč|šaltibaršč)/.test(lower)) {
                extracted.sriuba = item;
            } else if (!extracted.salotos && /(salot|mork|kopūst|agurk|pomidor|burokėl|daržov|ridik|cukinij|pekin)/.test(lower)) {
                extracted.salotos = item;
            } else if (!extracted.gerimas && /(arbat|kompot|vanduo|vanden|kakav|pien|sultys|sulč|gėrim|kefyr)/.test(lower)) {
                extracted.gerimas = item;
            } else if (!extracted.desertas && /(obuol|kriauš|banan|apelsin|mandarin|uog|bandel|vafl|sausain|jogurt|ledai|desert|vaisi|pyrag|duon|grietin)/.test(lower)) {
                extracted.desertas = item;
            } else if (!extracted.garnyras && /(košė|grik|ryž|makaron|bulv|kruop|lęš|kuskus|perl)/.test(lower) && !/(kotlet|kepsn|guliaš|troškin|žuv|višt|kiaul|jaut|varšk|blynel|maltinuk|šnicel|lietin|apkep|sklind|kukul|paprik)/.test(lower)) {
                extracted.garnyras = item;
            } else if (!extracted.pagrindinis) {
                extracted.pagrindinis = item;
            } else if (!extracted.garnyras) {
                extracted.garnyras = item;
            } else {
                extracted.desertas = extracted.desertas ? `${extracted.desertas}, ${item}` : item;
            }
        }

        for (const f of DISH_FIELDS) {
            if (extracted[f.key]) {
                currentMenu[dayId][f.key] = extracted[f.key];
            }
        }
        saveMenuToStorage();
        syncInputsFromMenuState();
        showToast('Dienos tekstas paskirstytas į laukelius! Galite juos pakoreguoti.');
    }

    // Visos savaitės teksto paskirstymas į 5 dienas
    function applyBulkWeekPaste() {
        const textarea = document.getElementById('bulkWeekTextarea');
        const text = (textarea ? textarea.value : '').trim();
        if (!text) {
            showToast('Įklijuokite savaitės valgiaraščio tekstą.');
            return;
        }

        const dayPatterns = [
            { id: 'pirmadienis', regex: /pirmadienis\s*[:\-–]?/i },
            { id: 'antradienis', regex: /antradienis\s*[:\-–]?/i },
            { id: 'treciadienis', regex: /tre[čc]iadienis\s*[:\-–]?/i },
            { id: 'ketvirtadienis', regex: /ketvirtadienis\s*[:\-–]?/i },
            { id: 'penktadienis', regex: /penktadienis\s*[:\-–]?/i }
        ];

        const matches = [];
        for (const dp of dayPatterns) {
            const m = dp.regex.exec(text);
            if (m) {
                matches.push({ id: dp.id, index: m.index, headLen: m[0].length });
            }
        }

        if (matches.length === 0) {
            // Jei dienų pavadinimų nėra, skaidome pagal pastraipas arba eilutes
            const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
            DAYS_CONFIG.forEach((d, idx) => {
                if (blocks[idx]) {
                    currentMenu[d.id].pilnasTekstas = blocks[idx];
                    distributeDayFullTextToFields(d.id);
                }
            });
        } else {
            matches.sort((a, b) => a.index - b.index);
            for (let i = 0; i < matches.length; i++) {
                const start = matches[i].index + matches[i].headLen;
                const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
                const chunk = text.slice(start, end).trim();
                if (chunk) {
                    currentMenu[matches[i].id].pilnasTekstas = chunk;
                    distributeDayFullTextToFields(matches[i].id);
                }
            }
        }

        saveMenuToStorage();
        syncInputsFromMenuState();
        closeBulkModal();
        showToast('Savaitės tekstas sėkmingai paskirstytas į dienas!');
    }

    // Serverio ir AI API būsenos patikrinimas
    async function checkServerApiStatus() {
        const dot = document.getElementById('apiStatusDot');
        const text = document.getElementById('apiStatusText');
        const modalBanner = document.getElementById('modalApiStatusBanner');

        try {
            const resp = await fetch(`${getApiBaseUrl()}/api/status`, { method: 'GET' });
            if (!resp.ok) throw new Error('Status not OK');
            const data = await resp.json();
            serverStatus = data;

            if (data.configured) {
                if (dot) {
                    dot.className = 'status-dot online';
                }
                if (text) {
                    text.textContent = `AI API paruošta (${String(data.provider || 'AI').toUpperCase()})`;
                }
                if (modalBanner) {
                    modalBanner.textContent = `✅ Serveris veikia ir AI API raktas sukonfigūruotas (${String(data.provider).toUpperCase()} – ${data.model}).`;
                }
                const alertSec = document.getElementById('apiNotConfiguredSection');
                if (alertSec) alertSec.classList.add('hidden');
            } else {
                if (dot) dot.className = 'status-dot offline';
                if (text) text.textContent = 'AI API nesukonfigūruota (Kaip prijungti?)';
                if (modalBanner) {
                    modalBanner.textContent = '⚠️ Serveris veikia, tačiau .env faile dar neįrašytas GEMINI_API_KEY arba OPENAI_API_KEY.';
                }
            }
            return data;
        } catch (err) {
            serverStatus = { serverRunning: false, configured: false, provider: null, model: null };
            if (dot) dot.className = 'status-dot offline';
            if (text) text.textContent = 'Serveris nepaleistas (Kaip prijungti AI?)';
            if (modalBanner) {
                modalBanner.textContent = '⚠️ Vietinis serveris šiuo metu nepasiekiamas. Paleiskite „paleisti-serveri.bat“ arba „node server.js“.';
            }
            return serverStatus;
        }
    }

    async function saveApiKeyToServer(provider, apiKey, feedbackEl) {
        if (!apiKey || apiKey.trim().length < 10) {
            if (feedbackEl) {
                feedbackEl.style.color = '#DC2626';
                feedbackEl.textContent = 'Įveskite tinkamą API raktą (bent 10 simbolių).';
            }
            return false;
        }

        try {
            if (feedbackEl) {
                feedbackEl.style.color = '#2E7D5B';
                feedbackEl.textContent = 'Saugoma serverio .env faile...';
            }
            const resp = await fetch(`${getApiBaseUrl()}/api/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ provider, apiKey: apiKey.trim() })
            });
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
                throw new Error(data.message || 'Nepavyko išsaugoti rakto.');
            }
            if (feedbackEl) {
                feedbackEl.style.color = '#16A34A';
                feedbackEl.textContent = '✅ API raktas saugiai išsaugotas serverio .env faile!';
            }
            await checkServerApiStatus();
            return true;
        } catch (err) {
            if (feedbackEl) {
                feedbackEl.style.color = '#DC2626';
                feedbackEl.textContent = 'Nepavyko susisiekti su vietiniu serveriu. Pirmiausia paleiskite „paleisti-serveri.bat“ arba „node server.js“.';
            }
            return false;
        }
    }

    // Pagrindinė savaitės meniu AI analizės funkcija
    async function analyzeWeeklyMenu() {
        if (!isAnyMenuEntered()) {
            showToast('Pirmiausia įrašykite bent kelių dienų patiekalus arba paspauskite „Užpildyti pavyzdinį meniu“.');
            document.getElementById('meniu-ivedimas')?.scrollIntoView({ behavior: 'smooth' });
            return;
        }

        const status = await checkServerApiStatus();
        const alertSection = document.getElementById('apiNotConfiguredSection');
        const loadingSection = document.getElementById('analysisLoadingSection');
        const resultsSection = document.getElementById('analizes-rezultatai');

        // Jei serveris nepaleistas arba AI API dar nesukonfigūruota – sąžiningai parodome instrukciją
        if (!status.serverRunning || !status.configured) {
            if (loadingSection) loadingSection.classList.add('hidden');
            if (alertSection) {
                alertSection.classList.remove('hidden');
                const titleEl = document.getElementById('apiAlertTitle');
                const subEl = document.getElementById('apiAlertSubtitle');
                if (!status.serverRunning) {
                    if (titleEl) titleEl.textContent = 'Vietinis AI serveris dar nepaleistas';
                    if (subEl) {
                        subEl.textContent = 'Kad API raktas būtų saugomas serverio pusėje ir analizė būtų tikra, paleiskite „paleisti-serveri.bat“ (arba „node server.js“) ir atidarykite http://localhost:8080.';
                    }
                } else {
                    if (titleEl) titleEl.textContent = 'Dirbtinio intelekto API raktas dar nesukonfigūruotas';
                    if (subEl) {
                        subEl.textContent = 'Serveris veikia, tačiau serverio .env faile dar nėra įrašyto GEMINI_API_KEY arba OPENAI_API_KEY. Įrašykite raktą žemiau arba .env faile.';
                    }
                }
                alertSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
        }

        if (alertSection) alertSection.classList.add('hidden');
        if (resultsSection) resultsSection.classList.add('hidden');
        if (loadingSection) {
            loadingSection.classList.remove('hidden');
            loadingSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        try {
            const resp = await fetch(`${getApiBaseUrl()}/api/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ menu: currentMenu })
            });

            const payload = await resp.json();
            if (!resp.ok || !payload.ok) {
                if (payload.error === 'AI_API_NOT_CONFIGURED') {
                    if (loadingSection) loadingSection.classList.add('hidden');
                    if (alertSection) {
                        alertSection.classList.remove('hidden');
                        alertSection.scrollIntoView({ behavior: 'smooth' });
                    }
                    return;
                }
                throw new Error(payload.message || 'Nepavyko atlikti AI analizės.');
            }

            currentAnalysisRecord = {
                analyzedAt: payload.analyzedAt || new Date().toISOString(),
                provider: payload.provider,
                model: payload.model,
                analysis: payload.analysis
            };
            saveAnalysisToStorage(currentAnalysisRecord);

            if (loadingSection) loadingSection.classList.add('hidden');
            renderAnalysisResults(currentAnalysisRecord);
            if (resultsSection) {
                resultsSection.classList.remove('hidden');
                resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            showToast('Savaitės valgiaraščio AI analizė sėkmingai atlikta!');
        } catch (err) {
            if (loadingSection) loadingSection.classList.add('hidden');
            showToast(`Klaida: ${err.message}`);
            if (alertSection) {
                alertSection.classList.remove('hidden');
                const titleEl = document.getElementById('apiAlertTitle');
                const subEl = document.getElementById('apiAlertSubtitle');
                if (titleEl) titleEl.textContent = 'Nepavyko gauti AI analizės atsakymo';
                if (subEl) subEl.textContent = `Serverio pranešimas: ${err.message}. Patikrinkite, ar jūsų API raktas yra galiojantis ir ar veikia interneto ryšys.`;
                alertSection.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }

    function renderAnalysisResults(record) {
        if (!record || !record.analysis) return;
        const data = record.analysis;
        const resultsSection = document.getElementById('analizes-rezultatai');
        if (resultsSection) resultsSection.classList.remove('hidden');

        // Meta informacija
        const metaEl = document.getElementById('resultsMetaText');
        if (metaEl) {
            const dt = record.analyzedAt ? new Date(record.analyzedAt) : new Date();
            const dateStr = dt.toLocaleString('lt-LT', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
            metaEl.textContent = `Analizė atlikta: ${dateStr} • AI modelis: ${record.model || 'AI API'} (pagal jūsų įvestą 5 dienų meniu)`;
        }

        // A. BENDRAS SAVAITĖS ĮVERTINIMAS
        const bendras = data.bendrasIvertinimas || {};
        const scoreVal = Number(bendras.balas) || 0;
        const scoreEl = document.getElementById('overallScoreValue');
        const circleEl = document.getElementById('overallScoreCircle');
        if (scoreEl) scoreEl.textContent = scoreVal > 0 ? String(scoreVal) : '–';
        if (circleEl) {
            if (scoreVal >= 8) {
                circleEl.style.borderColor = '#2E7D5B';
            } else if (scoreVal >= 5) {
                circleEl.style.borderColor = '#F59E0B';
            } else {
                circleEl.style.borderColor = '#DC2626';
            }
        }

        const headlineEl = document.getElementById('overallSummaryHeadline');
        if (headlineEl) {
            headlineEl.textContent = bendras['antrašte'] || bendras.antraste || 'Savaitės valgiaraščio įvertinimas';
        }

        const explEl = document.getElementById('overallExplanationText');
        if (explEl) {
            explEl.textContent = bendras.paaiskinimas || '';
        }

        const goodListEl = document.getElementById('overallGoodList');
        if (goodListEl) {
            const items = Array.isArray(bendras.kasGerai) ? bendras.kasGerai : [];
            goodListEl.innerHTML = items.length
                ? items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')
                : '<li>Nepateikta pastabų.</li>';
        }

        const issuesListEl = document.getElementById('overallIssuesList');
        if (issuesListEl) {
            const items = Array.isArray(bendras.pagrindinesProblemos) ? bendras.pagrindinesProblemos : [];
            issuesListEl.innerHTML = items.length
                ? items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')
                : '<li>Reikšmingų trūkumų nepastebėta.</li>';
        }

        // 8 Kriterijai
        const criteriaGrid = document.getElementById('criteriaGrid');
        if (criteriaGrid) {
            const krit = Array.isArray(bendras.kriterijai) ? bendras.kriterijai : [];
            criteriaGrid.innerHTML = krit.map((k) => {
                const rawStatus = String(k.busena || 'vidutiniskai').toLowerCase();
                let pillClass = 'pill-vidutiniskai';
                let pillLabel = 'Vidutiniškai';
                if (rawStatus.includes('ger')) {
                    pillClass = 'pill-gerai';
                    pillLabel = 'Gerai';
                } else if (rawStatus.includes('tais') || rawStatus.includes('silpn') || rawStatus.includes('blog')) {
                    pillClass = 'pill-taisytina';
                    pillLabel = 'Taisytina';
                }
                return `
                    <div class="criterion-card">
                        <div class="criterion-top">
                            <span class="criterion-name">${escapeHtml(k.pavadinimas)}</span>
                            <span class="criterion-pill ${pillClass}">${pillLabel}</span>
                        </div>
                        <p class="criterion-comment">${escapeHtml(k.komentaras)}</p>
                    </div>
                `;
            }).join('');
        }

        // Faktai ir prielaidos
        const factsList = document.getElementById('factsList');
        const assumptionsList = document.getElementById('assumptionsList');
        const fp = bendras.faktaiIrPrielaidos || {};
        if (factsList) {
            const fArr = Array.isArray(fp.faktai) ? fp.faktai : [];
            factsList.innerHTML = fArr.length
                ? fArr.map((f) => `<li>${escapeHtml(f)}</li>`).join('')
                : '<li>Analizuoti tik vartotojo tiesiogiai įrašyti patiekalai.</li>';
        }
        if (assumptionsList) {
            const aArr = Array.isArray(fp.prielaidosIrTrukstamaInfo) ? fp.prielaidosIrTrukstamaInfo : [];
            assumptionsList.innerHTML = aArr.length
                ? aArr.map((a) => `<li>${escapeHtml(a)}</li>`).join('')
                : '<li>Visi pagrindiniai laukai buvo aiškiai nurodyti.</li>';
        }

        // B. KIEKVIENOS DIENOS ANALIZĖ
        const dailyContainer = document.getElementById('dailyAnalysisContainer');
        if (dailyContainer) {
            const dienosArr = Array.isArray(data.dienuAnalize) ? data.dienuAnalize : [];
            dailyContainer.innerHTML = dienosArr.map((d, idx) => {
                const dayTitle = d.dienaPavadinimas || DAYS_CONFIG[idx]?.name || `Diena ${idx + 1}`;
                const renderList = (arr) => {
                    const list = Array.isArray(arr) ? arr : (arr ? [String(arr)] : []);
                    return list.length
                        ? `<ul class="styled-list compact">${list.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`
                        : '<p>–</p>';
                };

                return `
                    <article class="daily-analysis-card">
                        <div class="daily-analysis-head">
                            <h4>${idx + 1}. ${escapeHtml(dayTitle)}</h4>
                        </div>
                        <div class="daily-analysis-grid">
                            <div class="daily-point-box">
                                <h5>✅ Kas šioje dienoje yra gerai</h5>
                                ${renderList(d.kasGerai)}
                            </div>
                            <div class="daily-point-box">
                                <h5>🔍 Ko galimai trūksta</h5>
                                ${renderList(d.koTruksta)}
                            </div>
                            <div class="daily-point-box">
                                <h5>🔄 Ką AI pakeistų</h5>
                                ${renderList(d.kaPakeistu)}
                            </div>
                            <div class="daily-point-box">
                                <h5>➕ Ką AI pridėtų</h5>
                                ${renderList(d.kaPridetu)}
                            </div>
                        </div>
                        <div class="daily-example-banner">
                            <strong>🌟 Konkretus patobulintos šios dienos meniu pavyzdys:</strong>
                            <p>${escapeHtml(d.patobulintasPavyzdys || '')}</p>
                        </div>
                    </article>
                `;
            }).join('');
        }

        // C. KONKRETŪS PAKEITIMAI
        const changesContainer = document.getElementById('specificChangesContainer');
        if (changesContainer) {
            const changesArr = Array.isArray(data.konkretusPakeitimai) ? data.konkretusPakeitimai : [];
            changesContainer.innerHTML = changesArr.map((ch) => `
                <div class="change-card">
                    <div class="change-card-top">
                        <span class="change-category">${escapeHtml(ch.kategorija || 'Pasiūlymas')}</span>
                        <span class="change-day">${escapeHtml(ch.diena || '')}</span>
                    </div>
                    <div class="change-original">
                        <strong>Originaliame meniu:</strong> ${escapeHtml(ch.originalas || '–')}
                    </div>
                    <div class="change-proposal">
                        „${escapeHtml(ch.pasiulymas || '')}“
                    </div>
                    <p class="change-why">
                        <strong>Kodėl tai naudinga:</strong> ${escapeHtml(ch.kodel || '')}
                    </p>
                </div>
            `).join('');
        }

        // D. PATOBULINTAS PENKIŲ DIENŲ MENIU
        const improvedContainer = document.getElementById('improvedMenuContainer');
        if (improvedContainer) {
            const improvedArr = Array.isArray(data.patobulintasMeniu) ? data.patobulintasMeniu : [];
            improvedContainer.innerHTML = improvedArr.map((dayItem, idx) => {
                const dayTitle = dayItem.dienaPavadinimas || DAYS_CONFIG[idx]?.name || `Diena ${idx + 1}`;
                const pat = dayItem.patiekalai || {};

                const dishesBoxes = DISH_FIELDS.map((field) => {
                    const cell = pat[field.key] || {};
                    const rawBusena = String(cell.busena || 'palikta').toLowerCase();
                    let statusBadge = '<span class="badge-status status-palikta">✓ Palikta originalu</span>';
                    let boxClass = 'improved-dish-box';

                    if (rawBusena.includes('pakeist')) {
                        statusBadge = '<span class="badge-status status-pakeista">↻ Pakeista</span>';
                        boxClass = 'improved-dish-box is-changed';
                    } else if (rawBusena.includes('prid')) {
                        statusBadge = '<span class="badge-status status-prideta">＋ Pridėta</span>';
                        boxClass = 'improved-dish-box is-added';
                    }

                    const showOld = (rawBusena.includes('pakeist') || rawBusena.includes('prid')) && cell.originalas && cell.originalas !== cell.reiksme;

                    return `
                        <div class="${boxClass}">
                            <div class="dish-box-top">
                                <span class="dish-cat-label">${field.icon} ${escapeHtml(field.label)}</span>
                                ${statusBadge}
                            </div>
                            <div class="dish-new-val">${escapeHtml(cell.reiksme || '–')}</div>
                            ${showOld ? `<div class="dish-old-val">Buvo: ${escapeHtml(cell.originalas)}</div>` : ''}
                            ${cell.paaiskinimas ? `<div class="dish-reason">${escapeHtml(cell.paaiskinimas)}</div>` : ''}
                        </div>
                    `;
                }).join('');

                return `
                    <div class="improved-day-card">
                        <div class="improved-day-header">${idx + 1}. ${escapeHtml(dayTitle)} – Patobulintas valgiaraštis</div>
                        <div class="improved-dishes-grid">
                            ${dishesBoxes}
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    // Rezultatų atsisiuntimas (.txt ir .html)
    function downloadTextReport() {
        if (!currentAnalysisRecord || !currentAnalysisRecord.analysis) {
            showToast('Nėra sugeneruotų analizės rezultatų.');
            return;
        }
        const a = currentAnalysisRecord.analysis;
        const b = a.bendrasIvertinimas || {};
        const lines = [
            '====================================================================',
            ' MOKYKLOS MITYBOS GIDAS – SAVAITĖS MENIU AI ANALIZĖS ATASKAITA',
            ' STEAM projektas • Kūrėjai: Pijus, Ignas ir Dominykas',
            '====================================================================',
            '',
            'A. BENDRAS SAVAITĖS ĮVERTINIMAS',
            `Įvertinimas: ${b.balas || '-'} / 10`,
            `Paaiškinimas: ${b.paaiskinimas || ''}`,
            '',
            'Kas visos savaitės meniu yra gerai:',
            ...(b.kasGerai || []).map((x) => `  + ${x}`),
            '',
            'Pagrindinės problemos arba pastebėti trūkumai:',
            ...(b.pagrindinesProblemos || []).map((x) => `  - ${x}`),
            '',
            '--------------------------------------------------------------------',
            'B. KIEKVIENOS DIENOS ANALIZĖ',
            '--------------------------------------------------------------------'
        ];

        for (const d of (a.dienuAnalize || [])) {
            lines.push(`\n[${(d.dienaPavadinimas || '').toUpperCase()}]`);
            lines.push(`  Kas gerai: ${(d.kasGerai || []).join('; ')}`);
            lines.push(`  Ko trūksta: ${(d.koTruksta || []).join('; ')}`);
            lines.push(`  Ką AI pakeistų: ${(d.kaPakeistu || []).join('; ')}`);
            lines.push(`  Ką AI pridėtų: ${(d.kaPridetu || []).join('; ')}`);
            lines.push(`  Patobulintas pavyzdys: ${d.patobulintasPavyzdys || ''}`);
        }

        lines.push('\n--------------------------------------------------------------------');
        lines.push('C. KONKRETŪS PAKEITIMAI');
        lines.push('--------------------------------------------------------------------');
        for (const c of (a.konkretusPakeitimai || [])) {
            lines.push(`\n* [${c.kategorija || ''} – ${c.diena || ''}]`);
            lines.push(`  Originalas: ${c.originalas || ''}`);
            lines.push(`  Pasiūlymas: ${c.pasiulymas || ''}`);
            lines.push(`  Kodėl: ${c.kodel || ''}`);
        }

        lines.push('\n--------------------------------------------------------------------');
        lines.push('D. PATOBULINTAS PENKIŲ DIENŲ MENIU');
        lines.push('--------------------------------------------------------------------');
        for (const pm of (a.patobulintasMeniu || [])) {
            lines.push(`\n=== ${(pm.dienaPavadinimas || '').toUpperCase()} ===`);
            const pat = pm.patiekalai || {};
            for (const f of DISH_FIELDS) {
                const cell = pat[f.key] || {};
                lines.push(`  - ${f.label}: ${cell.reiksme || '-'} [${(cell.busena || 'palikta').toUpperCase()}] (${cell.paaiskinimas || ''})`);
            }
        }

        const blob = new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'mokyklos-mitybos-gidas-analize.txt';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast('Tekstinė ataskaita (.txt) išsaugota!');
    }

    function downloadHtmlReport() {
        const resultsEl = document.getElementById('analizes-rezultatai');
        if (!resultsEl || resultsEl.classList.contains('hidden')) {
            showToast('Nėra sugeneruotų analizės rezultatų.');
            return;
        }
        const clone = resultsEl.cloneNode(true);
        clone.querySelectorAll('.no-print').forEach((el) => el.remove());

        const htmlDoc = `<!DOCTYPE html>
<html lang="lt">
<head>
<meta charset="UTF-8">
<title>Mokyklos mitybos gidas – AI analizės ataskaita</title>
<style>
body { font-family: 'Segoe UI', Roboto, sans-serif; color: #14261D; background: #F8FCF9; padding: 32px; line-height: 1.6; max-width: 1100px; margin: 0 auto; }
h1, h2, h3, h4, h5 { color: #163A2A; }
.result-block { background: #fff; border: 2px solid #D8F3DC; border-radius: 18px; padding: 24px; margin-bottom: 24px; }
.badge-status { padding: 2px 8px; border-radius: 99px; font-weight: bold; font-size: 12px; background: #E8F5EE; }
.improved-day-card, .daily-analysis-card, .change-card { border: 1px solid #B7E4C7; border-radius: 12px; padding: 16px; margin-bottom: 14px; background: #fff; }
</style>
</head>
<body>
<h1>🥗 Mokyklos mitybos gidas – Savaitės valgiaraščio AI analizė</h1>
<p><strong>STEAM projektas:</strong> Pijus, Ignas ir Dominykas</p>
${clone.innerHTML}
</body>
</html>`;

        const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'mokyklos-mitybos-gidas-ataskaita.html';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast('Pilna ataskaita (.html) išsaugota!');
    }

    // Modalų valdymas
    function openBulkModal() {
        document.getElementById('bulkPasteModal')?.classList.remove('hidden');
    }
    function closeBulkModal() {
        document.getElementById('bulkPasteModal')?.classList.add('hidden');
    }
    function openApiModal() {
        checkServerApiStatus();
        document.getElementById('apiConfigModal')?.classList.remove('hidden');
    }
    function closeApiModal() {
        document.getElementById('apiConfigModal')?.classList.add('hidden');
    }

    function openCustomDishModal(preselectedDay = 'visos', preselectedCat = 'pagrindinis') {
        const modal = document.getElementById('customDishModal');
        if (!modal) return;

        const daySelect = document.getElementById('customDishDaySelect');
        if (daySelect) daySelect.value = preselectedDay || 'visos';

        const catSelect = document.getElementById('customDishCategorySelect');
        if (catSelect) catSelect.value = preselectedCat || 'pagrindinis';

        const nameInput = document.getElementById('customDishNameInput');
        if (nameInput) {
            nameInput.value = '';
            setTimeout(() => nameInput.focus(), 80);
        }

        const kcalInput = document.getElementById('customDishKcal');
        if (kcalInput) kcalInput.value = '';
        const proteinInput = document.getElementById('customDishProtein');
        if (proteinInput) proteinInput.value = '';
        const fatInput = document.getElementById('customDishFat');
        if (fatInput) fatInput.value = '';
        const carbsInput = document.getElementById('customDishCarbs');
        if (carbsInput) carbsInput.value = '';
        const fiberInput = document.getElementById('customDishFiber');
        if (fiberInput) fiberInput.value = '';

        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    function closeCustomDishModal() {
        const modal = document.getElementById('customDishModal');
        if (!modal) return;
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }

    function handleSaveCustomDish() {
        const nameInput = document.getElementById('customDishNameInput');
        const name = (nameInput?.value || '').trim();
        if (!name) {
            showToast('⚠️ Įveskite patiekalo pavadinimą!');
            nameInput?.focus();
            return;
        }

        const dayId = document.getElementById('customDishDaySelect')?.value || 'visos';
        const category = document.getElementById('customDishCategorySelect')?.value || 'pagrindinis';

        const userKcal = document.getElementById('customDishKcal')?.value;
        const userProtein = document.getElementById('customDishProtein')?.value;
        const userFat = document.getElementById('customDishFat')?.value;
        const userCarbs = document.getElementById('customDishCarbs')?.value;
        const userFiber = document.getElementById('customDishFiber')?.value;

        const estimated = estimateDishNutrition(name);

        const nutrition = {
            kcal: userKcal !== '' && !isNaN(parseFloat(userKcal)) ? Math.round(parseFloat(userKcal)) : Math.round(estimated.kcal),
            protein: userProtein !== '' && !isNaN(parseFloat(userProtein)) ? parseFloat(parseFloat(userProtein).toFixed(1)) : parseFloat(estimated.protein.toFixed(1)),
            fat: userFat !== '' && !isNaN(parseFloat(userFat)) ? parseFloat(parseFloat(userFat).toFixed(1)) : parseFloat(estimated.fat.toFixed(1)),
            carbs: userCarbs !== '' && !isNaN(parseFloat(userCarbs)) ? parseFloat(parseFloat(userCarbs).toFixed(1)) : parseFloat(estimated.carbs.toFixed(1)),
            fiber: userFiber !== '' && !isNaN(parseFloat(userFiber)) ? parseFloat(parseFloat(userFiber).toFixed(1)) : parseFloat(estimated.fiber.toFixed(1))
        };

        const newDish = {
            id: 'custom_' + Date.now(),
            name,
            dayId,
            category,
            nutrition
        };

        customDishes.push(newDish);
        saveCustomDishesToStorage();
        registerCustomDishesInNutritionDb();

        const autoSelect = document.getElementById('customDishAutoSelectCheckbox')?.checked;
        if (autoSelect) {
            const targetDays = dayId === 'visos' ? DAYS_CONFIG.map((d) => d.id) : [dayId];
            for (const dId of targetDays) {
                const currentVal = (currentMenu[dId][category] || '').trim();
                let items = currentVal ? splitDishList(currentVal) : [];
                const valClean = cleanDishNameForCompare(name);
                if (!items.some((it) => cleanDishNameForCompare(it) === valClean)) {
                    items.push(name);
                    currentMenu[dId][category] = items.join(', ');
                }
            }
            saveMenuToStorage();
        }

        closeCustomDishModal();
        renderDaysCards();
        syncInputsFromMenuState();
        showToast(`✅ Nuosavas patiekalas „${name}“ sėkmingai pridėtas!`);
    }

    function fillSampleMenu() {
        currentMenu = JSON.parse(JSON.stringify(SAMPLE_SCHOOL_MENU));
        saveMenuToStorage();
        syncInputsFromMenuState();
        document.getElementById('meniu-ivedimas')?.scrollIntoView({ behavior: 'smooth' });
        showToast('Užpildytas tikrasis 5 dienų mokyklos valgyklos meniu!');
    }

    function initEventListeners() {
        document.getElementById('fillSampleMenuBtn')?.addEventListener('click', fillSampleMenu);
        document.getElementById('heroSampleBtn')?.addEventListener('click', fillSampleMenu);

        document.getElementById('clearMenuBtn')?.addEventListener('click', clearEntireMenu);
        document.getElementById('clearMenuBottomBtn')?.addEventListener('click', clearEntireMenu);

        document.getElementById('analyzeMenuTopBtn')?.addEventListener('click', analyzeWeeklyMenu);
        document.getElementById('analyzeMenuBtn')?.addEventListener('click', analyzeWeeklyMenu);

        document.getElementById('openBulkPasteModalBtn')?.addEventListener('click', openBulkModal);
        document.getElementById('closeBulkModalBtn')?.addEventListener('click', closeBulkModal);
        document.getElementById('cancelBulkModalBtn')?.addEventListener('click', closeBulkModal);
        document.getElementById('applyBulkWeekBtn')?.addEventListener('click', applyBulkWeekPaste);

        // Nuosavų patiekalų modalas
        document.getElementById('openCustomDishModalBtn')?.addEventListener('click', () => openCustomDishModal());
        document.getElementById('closeCustomDishModalBtn')?.addEventListener('click', closeCustomDishModal);
        document.getElementById('cancelCustomDishModalBtn')?.addEventListener('click', closeCustomDishModal);
        document.getElementById('saveCustomDishBtn')?.addEventListener('click', handleSaveCustomDish);
        document.getElementById('customDishModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'customDishModal') closeCustomDishModal();
        });

        document.getElementById('apiStatusBtn')?.addEventListener('click', openApiModal);
        document.getElementById('closeApiModalBtn')?.addEventListener('click', closeApiModal);
        document.getElementById('cancelApiModalBtn')?.addEventListener('click', closeApiModal);

        document.getElementById('saveModalApiKeyBtn')?.addEventListener('click', async () => {
            const provider = document.getElementById('modalProviderSelect')?.value || 'gemini';
            const key = document.getElementById('modalApiKeyInput')?.value || '';
            const fb = document.getElementById('modalKeyFeedback');
            const ok = await saveApiKeyToServer(provider, key, fb);
            if (ok) {
                const input = document.getElementById('modalApiKeyInput');
                if (input) input.value = '';
                setTimeout(closeApiModal, 900);
            }
        });

        document.getElementById('saveInlineApiKeyBtn')?.addEventListener('click', async () => {
            const provider = document.getElementById('inlineProviderSelect')?.value || 'gemini';
            const key = document.getElementById('inlineApiKeyInput')?.value || '';
            const fb = document.getElementById('inlineKeyFeedback');
            const ok = await saveApiKeyToServer(provider, key, fb);
            if (ok) {
                const input = document.getElementById('inlineApiKeyInput');
                if (input) input.value = '';
                analyzeWeeklyMenu();
            }
        });

        document.getElementById('editMenuFromResultsBtn')?.addEventListener('click', () => {
            document.getElementById('meniu-ivedimas')?.scrollIntoView({ behavior: 'smooth' });
            showToast('Galite koreguoti bet kurios dienos patiekalus ir spausti „Analizuoti savaitės meniu“.');
        });

        document.getElementById('printResultsBtn')?.addEventListener('click', () => {
            window.print();
        });

        document.getElementById('downloadTxtReportBtn')?.addEventListener('click', downloadTextReport);
        document.getElementById('downloadHtmlReportBtn')?.addEventListener('click', downloadHtmlReport);
    }

    // Sąsaja (Bridge) išplėstai mitybos stebėjimo sistemai – neliečia esamo valgyklos funkcionalumo
    window.SchoolCanteenBridge = {
        DAYS_CONFIG,
        DISH_FIELDS,
        REAL_SCHOOL_CONFIG,
        DISH_NUTRITION_DB,
        estimateDishNutrition,
        calculateDayNutrition,
        splitDishList,
        showToast,
        getApiBaseUrl,
        getCurrentMenu: () => currentMenu,
        getActiveDayTab: () => activeDayTab,
        setActiveDayTab: (dayId, scroll) => setActiveDayTab(dayId, scroll),
        checkServerApiStatus,
        saveApiKeyToServer
    };

    document.addEventListener('DOMContentLoaded', () => {
        renderDaysCards();
        initDayTabs();
        initEventListeners();
    });
})();
