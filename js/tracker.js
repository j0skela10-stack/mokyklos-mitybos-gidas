/**
 * „Mokyklos mitybos gidas“ – Pilnos mitybos stebėjimo sistemos modulis (js/tracker.js)
 * Integruojamas į esamą mokyklos valgyklos svetainę jos nekeičiant ir negadinant.
 *
 * Duomenų saugojimas (localStorage):
 * - mmg_people_v1: žmonių profiliai (id, firstName, lastName, birthDate, age, heightCm, weightKg, gender, activity)
 * - mmg_active_person_v1: aktyvaus žmogaus ID
 * - mmg_diary_v1: { [personId]: { [YYYY-MM-DD]: { meals: [...], waterMl: number } } }
 * - mmg_advisor_cache_v1: { [personId]: { analyzedAt, provider, model, advice } }
 */

(function () {
    'use strict';

    const KEY_PEOPLE = 'mmg_people_v1';
    const KEY_ACTIVE_PERSON = 'mmg_active_person_v1';
    const KEY_DIARY = 'mmg_diary_v1';
    const KEY_ADVISOR_CACHE = 'mmg_advisor_cache_v1';
    const KEY_ACTIVE_SECTION = 'mmg_active_section_v1';

    const ACTIVITY_LABELS = {
        zemas: { label: 'Žemas aktyvumas', factor: 1.2 },
        vidutinis: { label: 'Vidutinis aktyvumas', factor: 1.45 },
        aukstas: { label: 'Aukštas aktyvumas', factor: 1.65 },
        labai_aukstas: { label: 'Labai aukštas aktyvumas', factor: 1.85 }
    };

    const MEAL_LABELS = {
        pusryciai: { icon: '🌅', name: 'Pusryčiai' },
        pietus: { icon: '🍽️', name: 'Pietūs' },
        valgykla: { icon: '🏫', name: 'Mokyklos valgykla' },
        vakariene: { icon: '🌙', name: 'Vakarienė' },
        uzkandziai: { icon: '🍎', name: 'Užkandžiai' }
    };

    const WEEKDAY_NAMES = {
        pirmadienis: 'Pirmadienis',
        antradienis: 'Antradienis',
        treciadienis: 'Trečiadienis',
        ketvirtadienis: 'Ketvirtadienis',
        penktadienis: 'Penktadienis'
    };

    // ===== BŪSENA =====
    let people = loadJson(KEY_PEOPLE, []);
    let diaryStore = loadJson(KEY_DIARY, {});
    let advisorCache = loadJson(KEY_ADVISOR_CACHE, {});
    let activePersonId = localStorage.getItem(KEY_ACTIVE_PERSON) || '';
    if (activePersonId && !people.some((p) => p.id === activePersonId)) {
        activePersonId = people.length ? people[0].id : '';
    }
    if (!activePersonId && people.length) {
        activePersonId = people[0].id;
    }

    let currentSection = localStorage.getItem(KEY_ACTIVE_SECTION) || 'valgykla';
    if (!['valgykla', 'kitas-maistas', 'zmones'].includes(currentSection)) {
        currentSection = 'valgykla';
    }

    let statsSelectedDate = getTodayIso();
    let statsTrendPeriod = 7;
    let activePersonSubtab = 'statistika';

    // Kito maisto laikinoji peržiūros lentelė, garnyrai ir nuotrauka
    let reviewItems = [];
    let selectedSides = new Map(); // key: sideName -> { name, grams }
    let uploadedPhotoBase64 = null;
    let uploadedPhotoMime = null;

    // ===== PAGALBINĖS FUNKCIJOS =====
    function loadJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function saveJson(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.warn('localStorage klaida:', e);
        }
    }

    function getTodayIso() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function shiftIsoDate(isoDate, deltaDays) {
        const [y, m, d] = isoDate.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        dt.setDate(dt.getDate() + deltaDays);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    function formatShortDateLt(isoDate) {
        const [, m, d] = isoDate.split('-');
        return `${m}-${d}`;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function notify(msg) {
        if (window.SchoolCanteenBridge && typeof window.SchoolCanteenBridge.showToast === 'function') {
            window.SchoolCanteenBridge.showToast(msg);
        } else {
            console.log(msg);
        }
    }

    function getApiBase() {
        if (window.SchoolCanteenBridge && typeof window.SchoolCanteenBridge.getApiBaseUrl === 'function') {
            return window.SchoolCanteenBridge.getApiBaseUrl();
        }
        return window.location.protocol === 'file:' ? 'http://localhost:8080' : '';
    }

    function calcAgeFromBirthDate(birthDateStr) {
        if (!birthDateStr) return null;
        const dob = new Date(birthDateStr);
        if (isNaN(dob.getTime())) return null;
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        const mDiff = today.getMonth() - dob.getMonth();
        if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) {
            age--;
        }
        return Math.max(1, age);
    }

    function getPersonAge(person) {
        if (!person) return 0;
        if (person.birthDate) {
            const computed = calcAgeFromBirthDate(person.birthDate);
            if (computed !== null) return computed;
        }
        return Number(person.age) || 0;
    }

    function getPersonFullName(person) {
        if (!person) return 'Nepasirinkta';
        return `${person.firstName || ''} ${person.lastName || ''}`.trim();
    }

    function getPersonInitials(person) {
        if (!person) return '?';
        const a = (person.firstName || '').trim().charAt(0).toUpperCase();
        const b = (person.lastName || '').trim().charAt(0).toUpperCase();
        return (a + b) || '?';
    }

    function getActivePerson() {
        return people.find((p) => p.id === activePersonId) || null;
    }

    function getPersonDayRecord(personId, dateIso) {
        if (!personId || !dateIso) return { meals: [], waterMl: 0 };
        const pMap = diaryStore[personId] || {};
        const dayRec = pMap[dateIso];
        if (!dayRec) return { meals: [], waterMl: 0 };
        return {
            meals: Array.isArray(dayRec.meals) ? dayRec.meals : [],
            waterMl: Number(dayRec.waterMl) || 0
        };
    }

    function ensurePersonDayRecord(personId, dateIso) {
        if (!diaryStore[personId]) diaryStore[personId] = {};
        if (!diaryStore[personId][dateIso]) {
            diaryStore[personId][dateIso] = { meals: [], waterMl: 0 };
        }
        return diaryStore[personId][dateIso];
    }

    function sumMealList(meals) {
        return (meals || []).reduce(
            (acc, item) => {
                acc.kcal += Number(item.kcal) || 0;
                acc.protein += Number(item.protein) || 0;
                acc.carbs += Number(item.carbs) || 0;
                acc.fat += Number(item.fat) || 0;
                acc.fiber += Number(item.fiber) || 0;
                acc.sugar += Number(item.sugar) || 0;
                return acc;
            },
            { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 }
        );
    }

    // ===== 7. MITYBOS POREIKIŲ SKAIČIUOKLĖ (SAUGI VAIKAMS IR PAAUGLIAMS) =====
    function calculateNutritionNeeds(person) {
        if (!person) return null;
        const age = getPersonAge(person);
        const weight = Number(person.weightKg) || 60;
        const height = Number(person.heightCm) || 165;
        const activityKey = person.activity || 'vidutinis';
        const activityMeta = ACTIVITY_LABELS[activityKey] || ACTIVITY_LABELS.vidutinis;
        const waterMl = Math.round(Math.min(3500, Math.max(1200, weight * 35)));

        // SVARBU: Vaikams ir paaugliams (< 18 m.) netaikome suaugusiųjų svorio metimo / kalorijų deficito skaičiuoklių!
        if (age < 18) {
            return {
                isMinor: true,
                age,
                waterMl,
                activityLabel: activityMeta.label,
                // Tik bendri orientaciniai palyginimo rėžiai (ne dieta ir ne deficitas)
                referenceKcalRange: age < 10 ? '1400–1800' : age < 14 ? '1800–2200' : '2100–2600',
                referenceFiberRange: age < 10 ? '18–22' : '22–28',
                targetsForBars: {
                    kcal: age < 10 ? 1600 : age < 14 ? 2000 : 2300,
                    protein: Math.round(weight * 1.1),
                    carbs: age < 10 ? 210 : age < 14 ? 260 : 300,
                    fat: age < 10 ? 55 : age < 14 ? 65 : 75,
                    fiber: age < 10 ? 20 : 25,
                    waterMl
                }
            };
        }

        // Suaugusiesiems (>= 18 m.): Mifflin-St Jeor palaikymo (TDEE) skaičiuoklė
        let genderOffset = -78; // vidurkis, jei nenurodyta
        if (person.gender === 'vyras') genderOffset = 5;
        if (person.gender === 'moteris') genderOffset = -161;

        const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);
        const tdee = Math.round(bmr * activityMeta.factor);

        // Subalansuotos mitybos orientaciniai poreikiai (palaikymui):
        // Baltymai ~18-20%, Riebalai ~28-30%, Angliavandeniai ~50-54%
        const proteinG = Math.round((tdee * 0.19) / 4);
        const fatG = Math.round((tdee * 0.28) / 9);
        const carbsG = Math.round((tdee - proteinG * 4 - fatG * 9) / 4);
        const fiberG = person.gender === 'vyras' ? 32 : 26;

        return {
            isMinor: false,
            age,
            bmr,
            tdee,
            proteinG,
            carbsG,
            fatG,
            fiberG,
            waterMl,
            activityLabel: activityMeta.label,
            targetsForBars: {
                kcal: tdee,
                protein: proteinG,
                carbs: carbsG,
                fat: fatG,
                fiber: fiberG,
                waterMl
            }
        };
    }

    // ===== 1. PAGRINDINĖ NAVIGACIJA =====
    function switchMainSection(sectionName) {
        currentSection = sectionName;
        try { localStorage.setItem(KEY_ACTIVE_SECTION, sectionName); } catch (e) { /* ignore */ }

        document.querySelectorAll('.primary-tab-btn').forEach((btn) => {
            const active = btn.getAttribute('data-section') === sectionName;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        document.querySelectorAll('.app-view-section').forEach((sec) => {
            const match = sec.getAttribute('data-view') === sectionName;
            sec.classList.toggle('hidden', !match);
        });

        if (sectionName === 'valgykla') {
            refreshCanteenDiaryBar();
        } else if (sectionName === 'kitas-maistas') {
            syncAllPersonSelects();
        } else if (sectionName === 'zmones') {
            renderPeopleSection();
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function setActivePerson(personId, silent) {
        if (personId && !people.some((p) => p.id === personId)) return;
        activePersonId = personId || '';
        try { localStorage.setItem(KEY_ACTIVE_PERSON, activePersonId); } catch (e) { /* ignore */ }

        syncAllPersonSelects();
        refreshCanteenDiaryBar();
        if (currentSection === 'zmones') {
            renderPeopleSection();
        }
        if (!silent && activePersonId) {
            const p = getActivePerson();
            if (p) notify(`Aktyvus profilis: ${getPersonFullName(p)}`);
        }
    }

    function syncAllPersonSelects() {
        const selects = [
            document.getElementById('headerActivePersonSelect'),
            document.getElementById('canteenPersonSelect'),
            document.getElementById('otherFoodPersonSelect')
        ];

        const badge = document.getElementById('navPeopleCount');
        if (badge) badge.textContent = String(people.length);

        for (const sel of selects) {
            if (!sel) continue;
            if (people.length === 0) {
                sel.innerHTML = '<option value="">Nėra žmonių – sukurkite profilį</option>';
                sel.value = '';
            } else {
                sel.innerHTML = people
                    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(getPersonFullName(p))} (${getPersonAge(p)} m.)</option>`)
                    .join('');
                sel.value = activePersonId || people[0].id;
            }
        }
    }

    // ===== 2. ŽMONIŲ VALDYMAS =====
    function openPersonModal(editPersonId) {
        const modal = document.getElementById('personModal');
        if (!modal) return;

        const titleEl = document.getElementById('personModalTitle');
        const idInput = document.getElementById('personEditId');
        const fnInput = document.getElementById('personFirstNameInput');
        const lnInput = document.getElementById('personLastNameInput');
        const bdInput = document.getElementById('personBirthDateInput');
        const ageInput = document.getElementById('personAgeInput');
        const hInput = document.getElementById('personHeightInput');
        const wInput = document.getElementById('personWeightInput');
        const gSelect = document.getElementById('personGenderSelect');
        const aSelect = document.getElementById('personActivitySelect');

        const existing = editPersonId ? people.find((p) => p.id === editPersonId) : null;
        if (existing) {
            if (titleEl) titleEl.textContent = '✏️ Redaguoti žmogaus profilį';
            idInput.value = existing.id;
            fnInput.value = existing.firstName || '';
            lnInput.value = existing.lastName || '';
            bdInput.value = existing.birthDate || '';
            ageInput.value = getPersonAge(existing) || '';
            hInput.value = existing.heightCm || '';
            wInput.value = existing.weightKg || '';
            gSelect.value = existing.gender || 'nenurodyta';
            aSelect.value = existing.activity || 'vidutinis';
        } else {
            if (titleEl) titleEl.textContent = '👤 Pridėti naują žmogų';
            idInput.value = '';
            fnInput.value = '';
            lnInput.value = '';
            bdInput.value = '';
            ageInput.value = '';
            hInput.value = '';
            wInput.value = '';
            gSelect.value = 'nenurodyta';
            aSelect.value = 'vidutinis';
        }

        modal.classList.remove('hidden');
        setTimeout(() => fnInput?.focus(), 60);
    }

    function closePersonModal() {
        document.getElementById('personModal')?.classList.add('hidden');
    }

    function savePersonFromModal() {
        const editId = document.getElementById('personEditId')?.value || '';
        const firstName = (document.getElementById('personFirstNameInput')?.value || '').trim();
        const lastName = (document.getElementById('personLastNameInput')?.value || '').trim();
        const birthDate = (document.getElementById('personBirthDateInput')?.value || '').trim();
        const ageRaw = document.getElementById('personAgeInput')?.value;
        const heightCm = Number(document.getElementById('personHeightInput')?.value);
        const weightKg = Number(document.getElementById('personWeightInput')?.value);
        const gender = document.getElementById('personGenderSelect')?.value || 'nenurodyta';
        const activity = document.getElementById('personActivitySelect')?.value || 'vidutinis';

        if (!firstName || !lastName) {
            notify('⚠️ Įveskite vardą ir pavardę.');
            return;
        }
        const computedAge = birthDate ? calcAgeFromBirthDate(birthDate) : Number(ageRaw);
        if (!computedAge || computedAge < 3 || computedAge > 110) {
            notify('⚠️ Įveskite teisingą gimimo datą arba amžių (3–110 m.).');
            return;
        }
        if (!heightCm || heightCm < 80 || heightCm > 240) {
            notify('⚠️ Įveskite teisingą ūgį centimetrais (80–240 cm).');
            return;
        }
        if (!weightKg || weightKg < 15 || weightKg > 250) {
            notify('⚠️ Įveskite teisingą svorį kilogramais (15–250 kg).');
            return;
        }

        if (editId) {
            const idx = people.findIndex((p) => p.id === editId);
            if (idx >= 0) {
                people[idx] = {
                    ...people[idx],
                    firstName,
                    lastName,
                    birthDate,
                    age: computedAge,
                    heightCm,
                    weightKg,
                    gender,
                    activity
                };
            }
            saveJson(KEY_PEOPLE, people);
            closePersonModal();
            syncAllPersonSelects();
            refreshCanteenDiaryBar();
            renderPeopleSection();
            notify(`✅ Profilis „${firstName} ${lastName}“ atnaujintas.`);
        } else {
            const newPerson = {
                id: 'person_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                firstName,
                lastName,
                birthDate,
                age: computedAge,
                heightCm,
                weightKg,
                gender,
                activity,
                createdAt: new Date().toISOString()
            };
            people.push(newPerson);
            saveJson(KEY_PEOPLE, people);
            activePersonId = newPerson.id;
            localStorage.setItem(KEY_ACTIVE_PERSON, activePersonId);
            closePersonModal();
            syncAllPersonSelects();
            refreshCanteenDiaryBar();
            renderPeopleSection();
            notify(`✅ Sukurtas naujas profilis: ${firstName} ${lastName}`);
        }
    }

    function deletePerson(personId) {
        const person = people.find((p) => p.id === personId);
        if (!person) return;
        const fullName = getPersonFullName(person);
        if (!confirm(`Ar tikrai norite ištrinti „${fullName}“ profilį ir visą jo maisto dienoraštį?`)) {
            return;
        }

        people = people.filter((p) => p.id !== personId);
        delete diaryStore[personId];
        delete advisorCache[personId];

        saveJson(KEY_PEOPLE, people);
        saveJson(KEY_DIARY, diaryStore);
        saveJson(KEY_ADVISOR_CACHE, advisorCache);

        activePersonId = people.length ? people[0].id : '';
        localStorage.setItem(KEY_ACTIVE_PERSON, activePersonId);

        syncAllPersonSelects();
        refreshCanteenDiaryBar();
        renderPeopleSection();
        notify(`🗑️ Profilis „${fullName}“ ištrintas.`);
    }

    function renderPeopleSection() {
        const grid = document.getElementById('peopleCardsGrid');
        const emptyState = document.getElementById('emptyPeopleState');
        const workspace = document.getElementById('personWorkspace');
        if (!grid) return;

        if (people.length === 0) {
            grid.innerHTML = '';
            emptyState?.classList.remove('hidden');
            workspace?.classList.add('hidden');
            return;
        }

        emptyState?.classList.add('hidden');
        workspace?.classList.remove('hidden');

        const todayIso = getTodayIso();
        grid.innerHTML = people.map((p) => {
            const isActive = p.id === activePersonId;
            const age = getPersonAge(p);
            const todayRec = getPersonDayRecord(p.id, todayIso);
            const todayTotals = sumMealList(todayRec.meals);
            const actLabel = (ACTIVITY_LABELS[p.activity] || ACTIVITY_LABELS.vidutinis).label;
            return `
                <article class="person-card ${isActive ? 'active' : ''}" data-select-person="${escapeHtml(p.id)}">
                    <div class="person-card-top">
                        <div class="person-avatar">${escapeHtml(getPersonInitials(p))}</div>
                        <div class="person-card-info">
                            <h4>${escapeHtml(getPersonFullName(p))}</h4>
                            <span>${age} m. • ${p.heightCm} cm • ${p.weightKg} kg</span>
                        </div>
                        ${isActive ? '<span class="active-person-tag">Aktyvus</span>' : ''}
                    </div>
                    <div class="person-card-meta">
                        <span>🏃 ${escapeHtml(actLabel)}</span>
                        <span>🔥 Šiandien: <strong>${Math.round(todayTotals.kcal)} kcal</strong> (${todayRec.meals.length} įr.)</span>
                    </div>
                    <div class="person-card-actions">
                        <button type="button" class="btn btn-outline btn-xs" data-open-stats="${escapeHtml(p.id)}">📊 Statistika</button>
                        <button type="button" class="btn btn-outline btn-xs" data-edit-person="${escapeHtml(p.id)}">✏️ Redaguoti</button>
                        <button type="button" class="btn btn-danger-soft btn-xs" data-del-person="${escapeHtml(p.id)}">🗑️</button>
                    </div>
                </article>
            `;
        }).join('');

        grid.querySelectorAll('[data-select-person]').forEach((card) => {
            card.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                setActivePerson(card.getAttribute('data-select-person'), true);
            });
        });
        grid.querySelectorAll('[data-open-stats]').forEach((btn) => {
            btn.addEventListener('click', () => {
                setActivePerson(btn.getAttribute('data-open-stats'), true);
                document.getElementById('personWorkspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
        grid.querySelectorAll('[data-edit-person]').forEach((btn) => {
            btn.addEventListener('click', () => openPersonModal(btn.getAttribute('data-edit-person')));
        });
        grid.querySelectorAll('[data-del-person]').forEach((btn) => {
            btn.addEventListener('click', () => deletePerson(btn.getAttribute('data-del-person')));
        });

        renderPersonWorkspace();
    }

    // ===== 3. MOKYKLOS VALGYKLOS INTEGRACIJA SU DIENORAŠČIU =====
    function getCanteenSelectedItemsForDay(dayId, portionMultiplier) {
        const bridge = window.SchoolCanteenBridge;
        if (!bridge) return [];
        const menu = bridge.getCurrentMenu();
        const dayObj = (menu && menu[dayId]) || {};
        const items = [];

        for (const field of bridge.DISH_FIELDS) {
            const rawVal = (dayObj[field.key] || '').trim();
            if (!rawVal) continue;
            const dishes = bridge.splitDishList(rawVal);
            for (const dishName of dishes) {
                const baseNut = bridge.estimateDishNutrition(dishName);
                const sugarEst = Number(((baseNut.carbs || 0) * (field.key === 'desertas' || field.key === 'gerimas' ? 0.35 : 0.12)).toFixed(1));
                items.push({
                    name: dishName,
                    categoryLabel: field.label,
                    portionMultiplier,
                    kcal: Math.round((baseNut.kcal || 0) * portionMultiplier),
                    protein: Number(((baseNut.protein || 0) * portionMultiplier).toFixed(1)),
                    carbs: Number(((baseNut.carbs || 0) * portionMultiplier).toFixed(1)),
                    fat: Number(((baseNut.fat || 0) * portionMultiplier).toFixed(1)),
                    fiber: Number(((baseNut.fiber || 0) * portionMultiplier).toFixed(1)),
                    sugar: Number((sugarEst * portionMultiplier).toFixed(1))
                });
            }
        }
        return items;
    }

    function refreshCanteenDiaryBar() {
        const bridge = window.SchoolCanteenBridge;
        if (!bridge) return;

        const daySelect = document.getElementById('canteenWeekdaySelect');
        const activeDay = bridge.getActiveDayTab ? bridge.getActiveDayTab() : 'pirmadienis';
        if (daySelect && daySelect.value !== activeDay) {
            daySelect.value = activeDay;
        }

        const portion = parseFloat(document.getElementById('canteenPortionSelect')?.value || '1') || 1;
        const previewEl = document.getElementById('canteenDiaryPreview');
        if (!previewEl) return;

        const items = getCanteenSelectedItemsForDay(activeDay, portion);
        const totals = sumMealList(items);
        const activePerson = getActivePerson();
        const portionPct = Math.round(portion * 100);

        if (items.length === 0) {
            previewEl.innerHTML = `<span class="preview-empty">Šiai dienai (${WEEKDAY_NAMES[activeDay] || activeDay}) dar nepasirinkta jokių patiekalų. Pažymėkite patiekalus žemiau esančiame valgyklos meniu.</span>`;
            return;
        }

        const personTag = activePerson
            ? `<strong>${escapeHtml(getPersonFullName(activePerson))}</strong>`
            : `<span class="text-warn">Pirmiausia pasirinkite arba sukurkite žmogų</span>`;

        previewEl.innerHTML = `
            <div class="preview-summary-line">
                <span>🎯 Pasirinkta <strong>${items.length} patiek.</strong> (${WEEKDAY_NAMES[activeDay]}, porcija ${portionPct}%) → ${personTag}</span>
                <span class="preview-macros">
                    🔥 <strong>${Math.round(totals.kcal)} kcal</strong> •
                    🥩 ${totals.protein.toFixed(1)} g •
                    🌾 ${totals.carbs.toFixed(1)} g •
                    🥑 ${totals.fat.toFixed(1)} g •
                    🥦 ${totals.fiber.toFixed(1)} g
                </span>
            </div>
        `;
    }

    function addCanteenSelectionToDiary() {
        const personId = document.getElementById('canteenPersonSelect')?.value || activePersonId;
        if (!personId || !people.some((p) => p.id === personId)) {
            notify('⚠️ Pirmiausia sukurkite arba pasirinkite žmogų!');
            openPersonModal();
            return;
        }

        const dayId = document.getElementById('canteenWeekdaySelect')?.value || 'pirmadienis';
        const dateIso = document.getElementById('canteenDiaryDateInput')?.value || getTodayIso();
        const eatenAt = (document.getElementById('canteenTimeInput')?.value || '12:30').trim();
        const portion = parseFloat(document.getElementById('canteenPortionSelect')?.value || '1') || 1;
        const portionLabel = portion === 1 ? 'visa porcija' : `${Math.round(portion * 100)}% porcijos`;

        const items = getCanteenSelectedItemsForDay(dayId, portion);
        if (items.length === 0) {
            notify('⚠️ Šiai dienai nepasirinkta jokių valgyklos patiekalų.');
            return;
        }

        const dayRec = ensurePersonDayRecord(personId, dateIso);
        const timestamp = new Date().toISOString();

        for (const it of items) {
            dayRec.meals.push({
                id: 'meal_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
                mealType: 'valgykla',
                source: 'canteen',
                sourceDay: WEEKDAY_NAMES[dayId] || dayId,
                portionLabel,
                eatenAt,
                name: `${it.name}${portion < 1 ? ` (${portionLabel})` : ''}`,
                grams: null,
                kcal: it.kcal,
                protein: it.protein,
                carbs: it.carbs,
                fat: it.fat,
                fiber: it.fiber,
                sugar: it.sugar,
                createdAt: timestamp
            });
        }

        saveJson(KEY_DIARY, diaryStore);
        const person = people.find((p) => p.id === personId);
        const totalKcal = Math.round(sumMealList(items).kcal);
        notify(`✅ Pridėta ${items.length} valgyklos patiek. (~${totalKcal} kcal) į ${getPersonFullName(person)} dienoraštį (${dateIso})!`);

        if (currentSection === 'zmones') {
            renderPeopleSection();
        }
    }

    // ===== 4 & 5. KITAS MAISTAS IR AI MAISTO ANALIZĖ =====
    function renderDbQuickSearch(query) {
        const box = document.getElementById('dbFoodSearchResults');
        if (!box || !window.FoodNutritionDB) return;
        const q = (query || '').trim();
        if (!q) {
            box.innerHTML = '';
            return;
        }
        const matches = window.FoodNutritionDB.searchProducts(q, 6);
        if (matches.length === 0) {
            box.innerHTML = '<div class="db-search-empty">Produktas nerastas bazėje – įveskite į lauką aukščiau ir naudokite „Analizuoti su AI“.</div>';
            return;
        }
        box.innerHTML = matches.map((m, idx) => `
            <button type="button" class="db-search-item-btn" data-db-pick="${idx}" data-db-name="${escapeHtml(m.name)}">
                <span><strong>${escapeHtml(m.name)}</strong> (${m.defaultGrams} g porcija)</span>
                <span class="db-search-kcal">${m.kcal} kcal / 100 g • B:${m.protein}g A:${m.carbs}g R:${m.fat}g</span>
            </button>
        `).join('');

        box.querySelectorAll('.db-search-item-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const prodName = btn.getAttribute('data-db-name');
                const prod = window.FoodNutritionDB.PRODUCTS_PER_100G.find((p) => p.name === prodName);
                if (!prod) return;
                const macros = window.FoodNutritionDB.calcForGrams(prod, prod.defaultGrams);
                reviewItems.push({
                    name: prod.name,
                    grams: prod.defaultGrams,
                    quantityEstimated: false,
                    estimationNote: '',
                    source: 'db',
                    per100: {
                        kcal: prod.kcal,
                        protein: prod.protein,
                        carbs: prod.carbs,
                        fat: prod.fat,
                        fiber: prod.fiber,
                        sugar: prod.sugar
                    },
                    ...macros
                });
                renderOtherFoodReviewTable('Pridėta iš patikimos produktų bazės (100 g).');
                const searchInput = document.getElementById('dbFoodSearchInput');
                if (searchInput) searchInput.value = '';
                box.innerHTML = '';
            });
        });
    }

    function buildSideDishItem(sideName, grams) {
        const dbMatch = window.FoodNutritionDB ? window.FoodNutritionDB.findProductInDb(sideName) : null;
        const g = Math.max(1, Number(grams) || (dbMatch ? dbMatch.defaultGrams : 100));
        if (dbMatch) {
            const macros = window.FoodNutritionDB.calcForGrams(dbMatch, g);
            return {
                name: dbMatch.name,
                grams: g,
                quantityEstimated: false,
                estimationNote: '',
                source: 'side',
                sideKey: sideName,
                per100: {
                    kcal: dbMatch.kcal,
                    protein: dbMatch.protein,
                    carbs: dbMatch.carbs,
                    fat: dbMatch.fat,
                    fiber: dbMatch.fiber,
                    sugar: dbMatch.sugar
                },
                ...macros
            };
        }
        return {
            name: sideName,
            grams: g,
            quantityEstimated: false,
            estimationNote: '',
            source: 'side',
            sideKey: sideName,
            kcal: 120,
            protein: 3,
            carbs: 22,
            fat: 2,
            fiber: 2,
            sugar: 1
        };
    }

    function mergeSelectedSidesIntoItems(baseItems) {
        const merged = [...baseItems];
        for (const [sideName, sideObj] of selectedSides.entries()) {
            const already = merged.some(
                (it) => it.sideKey === sideName || (it.name || '').toLowerCase() === sideName.toLowerCase()
            );
            if (!already) {
                merged.push(buildSideDishItem(sideName, sideObj.grams));
            }
        }
        return merged;
    }

    function updateSelectedSidesUi() {
        const badge = document.getElementById('selectedSidesCountBadge');
        if (badge) {
            const count = selectedSides.size;
            badge.textContent = `${count} pasirinkta`;
            badge.classList.toggle('hidden', count === 0);
        }
        document.querySelectorAll('.side-chip-btn').forEach((btn) => {
            const name = btn.getAttribute('data-side-name');
            btn.classList.toggle('active', selectedSides.has(name));
        });
    }

    function clearSelectedSides() {
        selectedSides.clear();
        updateSelectedSidesUi();
    }

    function handleAnalyzeFoodLocalDb() {
        const text = (document.getElementById('otherFoodTextInput')?.value || '').trim();
        if (!text && selectedSides.size === 0) {
            notify('⚠️ Įveskite maisto produktus arba pasirinkite garnyrą žemiau.');
            return;
        }
        if (!window.FoodNutritionDB) return;
        const parsed = text ? window.FoodNutritionDB.parseFoodTextLocally(text) : [];
        const combined = mergeSelectedSidesIntoItems(parsed);
        if (combined.length === 0) {
            notify('⚠️ Nepavyko atpažinti produktų. Patikrinkite įvestą tekstą.');
            return;
        }
        reviewItems = combined;
        renderOtherFoodReviewTable('Apskaičiuota pagal patikimą maistinių medžiagų duomenų bazę (įskaitant pasirinktus garnyrus).');
        document.getElementById('otherFoodReviewCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    async function handleAnalyzeFoodWithAi(usePhoto) {
        const text = (document.getElementById('otherFoodTextInput')?.value || '').trim();
        if (usePhoto && !uploadedPhotoBase64) {
            notify('⚠️ Pirmiausia pasirinkite arba nufotografuokite maisto nuotrauką.');
            return;
        }
        if (!usePhoto && !text) {
            notify('⚠️ Įveskite maisto aprašymą prieš paleisdami AI analizę.');
            return;
        }

        const loadingBox = document.getElementById('otherFoodLoadingBox');
        const reviewCard = document.getElementById('otherFoodReviewCard');
        loadingBox?.classList.remove('hidden');

        try {
            const payload = usePhoto
                ? { text, imageBase64: uploadedPhotoBase64, imageMimeType: uploadedPhotoMime }
                : { text };

            const resp = await fetch(`${getApiBase()}/api/analyze-food`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();

            if (!resp.ok || !data.ok) {
                if (data.error === 'AI_API_NOT_CONFIGURED') {
                    loadingBox?.classList.add('hidden');
                    if (!usePhoto) {
                        // Jei tai tekstas – pasiūlome vietinę DB analizę ir atidarome API nustatymų galimybę
                        notify('ℹ️ AI API nesukonfigūruota serveryje – pritaikyta patikima duomenų bazė.');
                        handleAnalyzeFoodLocalDb();
                        return;
                    }
                    notify('🔑 Nuotraukų AI atpažinimui reikia sukonfigūruoti API raktą serveryje (.env).');
                    openApiConfigModal();
                    return;
                }
                throw new Error(data.message || 'AI analizės klaida');
            }

            const aiItems = Array.isArray(data.result?.items) ? data.result.items : [];
            if (aiItems.length === 0) {
                throw new Error('AI neatpažino jokių maisto produktų.');
            }

            // Kryžminė patikra su patikima produktų baze (reikalavimas #5: AI atpažįsta produktus ir kiekius, DB užtikrina patikimas vertes)
            reviewItems = aiItems.map((it) => {
                const grams = Math.max(1, Math.round(Number(it.grams) || 100));
                const dbMatch = window.FoodNutritionDB ? window.FoodNutritionDB.findProductInDb(it.name) : null;
                if (dbMatch) {
                    const dbMacros = window.FoodNutritionDB.calcForGrams(dbMatch, grams);
                    return {
                        name: it.name || dbMatch.name,
                        grams,
                        quantityEstimated: Boolean(it.quantityEstimated),
                        estimationNote: it.estimationNote || '',
                        source: 'ai+db',
                        per100: {
                            kcal: dbMatch.kcal,
                            protein: dbMatch.protein,
                            carbs: dbMatch.carbs,
                            fat: dbMatch.fat,
                            fiber: dbMatch.fiber,
                            sugar: dbMatch.sugar
                        },
                        ...dbMacros
                    };
                }
                const factor100 = 100 / grams;
                return {
                    name: it.name || 'Atpažintas produktas',
                    grams,
                    quantityEstimated: Boolean(it.quantityEstimated),
                    estimationNote: it.estimationNote || '',
                    source: 'ai',
                    per100: {
                        kcal: Math.round((Number(it.kcal) || 0) * factor100),
                        protein: Number(((Number(it.protein) || 0) * factor100).toFixed(1)),
                        carbs: Number(((Number(it.carbs) || 0) * factor100).toFixed(1)),
                        fat: Number(((Number(it.fat) || 0) * factor100).toFixed(1)),
                        fiber: Number(((Number(it.fiber) || 0) * factor100).toFixed(1)),
                        sugar: Number(((Number(it.sugar) || 0) * factor100).toFixed(1))
                    },
                    kcal: Math.round(Number(it.kcal) || 0),
                    protein: Number((Number(it.protein) || 0).toFixed(1)),
                    carbs: Number((Number(it.carbs) || 0).toFixed(1)),
                    fat: Number((Number(it.fat) || 0).toFixed(1)),
                    fiber: Number((Number(it.fiber) || 0).toFixed(1)),
                    sugar: Number((Number(it.sugar) || 0).toFixed(1))
                };
            });

            reviewItems = mergeSelectedSidesIntoItems(reviewItems);
            loadingBox?.classList.add('hidden');
            const noteStr = data.result?.note ? ` (${data.result.note})` : '';
            renderOtherFoodReviewTable(`Atpažinta su AI (${data.model}) ir patikslinta pagal maistinių medžiagų bazę.${noteStr}`);
            reviewCard?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (err) {
            loadingBox?.classList.add('hidden');
            if (!usePhoto) {
                notify(`⚠️ Serverio AI nepasiekiamas (${err.message}) – apskaičiuota pagal duomenų bazę.`);
                handleAnalyzeFoodLocalDb();
            } else {
                notify(`⚠️ Nuotraukos AI analizė nepavyko: ${err.message}. Patikrinkite, ar paleistas serveris ir įrašytas API raktas.`);
                openApiConfigModal();
            }
        }
    }

    function renderOtherFoodReviewTable(metaText) {
        const card = document.getElementById('otherFoodReviewCard');
        const tbody = document.getElementById('otherFoodReviewTbody');
        const noticeEl = document.getElementById('otherFoodReviewNotice');
        const metaEl = document.getElementById('otherFoodReviewMeta');
        if (!card || !tbody) return;

        if (reviewItems.length === 0) {
            card.classList.add('hidden');
            return;
        }
        card.classList.remove('hidden');
        if (metaEl && metaText) metaEl.textContent = metaText;

        const hasEstimated = reviewItems.some((it) => it.quantityEstimated);
        if (noticeEl) {
            if (hasEstimated) {
                noticeEl.classList.remove('hidden');
                noticeEl.innerHTML = '<span>⚠️</span><span>Kai kurių produktų kiekis buvo nenurodytas arba įvertintas apytiksliai – patikrinkite ir (jei reikia) pataisykite gramus žemiau prieš išsaugant.</span>';
            } else {
                noticeEl.classList.add('hidden');
            }
        }

        tbody.innerHTML = reviewItems.map((it, idx) => `
            <tr class="${it.quantityEstimated ? 'row-estimated' : ''}">
                <td>
                    <input type="text" class="table-input table-input-name" data-rev-idx="${idx}" data-rev-field="name" value="${escapeHtml(it.name)}">
                    ${it.estimationNote ? `<div class="est-note-tag">⚠️ ${escapeHtml(it.estimationNote)}</div>` : ''}
                </td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="grams" value="${it.grams}" min="1" max="5000" step="1"></td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="kcal" value="${it.kcal}" min="0" step="1"></td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="protein" value="${it.protein}" min="0" step="0.1"></td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="carbs" value="${it.carbs}" min="0" step="0.1"></td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="fat" value="${it.fat}" min="0" step="0.1"></td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="fiber" value="${it.fiber}" min="0" step="0.1"></td>
                <td><input type="number" class="table-input table-input-num" data-rev-idx="${idx}" data-rev-field="sugar" value="${it.sugar}" min="0" step="0.1"></td>
                <td><button type="button" class="btn-remove-row" data-rev-del="${idx}" title="Pašalinti eilutę">✕</button></td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.table-input').forEach((inp) => {
            inp.addEventListener('change', (e) => {
                const idx = Number(e.target.getAttribute('data-rev-idx'));
                const field = e.target.getAttribute('data-rev-field');
                const item = reviewItems[idx];
                if (!item) return;

                if (field === 'name') {
                    item.name = e.target.value.trim() || 'Produktas';
                } else if (field === 'grams') {
                    const newG = Math.max(1, Math.round(Number(e.target.value) || 100));
                    item.grams = newG;
                    item.quantityEstimated = false;
                    item.estimationNote = '';
                    if (item.per100 && window.FoodNutritionDB) {
                        const recalc = window.FoodNutritionDB.calcForGrams(item.per100, newG);
                        Object.assign(item, recalc);
                    }
                    renderOtherFoodReviewTable();
                    return;
                } else {
                    item[field] = Math.max(0, Number(e.target.value) || 0);
                }
                updateOtherFoodReviewTotals();
            });
        });

        tbody.querySelectorAll('[data-rev-del]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-rev-del'));
                reviewItems.splice(idx, 1);
                renderOtherFoodReviewTable();
            });
        });

        updateOtherFoodReviewTotals();
    }

    function updateOtherFoodReviewTotals() {
        const totalsEl = document.getElementById('otherFoodReviewTotals');
        if (!totalsEl) return;
        const t = sumMealList(reviewItems);
        totalsEl.innerHTML = `
            <span><strong>Iš viso:</strong></span>
            <span class="rev-tot-chip">🔥 ${Math.round(t.kcal)} kcal</span>
            <span class="rev-tot-chip">🥩 Baltymai: ${t.protein.toFixed(1)} g</span>
            <span class="rev-tot-chip">🌾 Angliav.: ${t.carbs.toFixed(1)} g</span>
            <span class="rev-tot-chip">🥑 Riebalai: ${t.fat.toFixed(1)} g</span>
            <span class="rev-tot-chip">🥦 Skaidulos: ${t.fiber.toFixed(1)} g</span>
            <span class="rev-tot-chip">🍯 Cukrus: ${t.sugar.toFixed(1)} g</span>
        `;
    }

    function saveReviewedOtherFoodToDiary() {
        const personId = document.getElementById('otherFoodPersonSelect')?.value || activePersonId;
        if (!personId || !people.some((p) => p.id === personId)) {
            notify('⚠️ Pirmiausia pasirinkite arba sukurkite žmogų!');
            openPersonModal();
            return;
        }
        if (reviewItems.length === 0) {
            notify('⚠️ Nėra produktų, kuriuos būtų galima išsaugoti.');
            return;
        }

        const dateIso = document.getElementById('otherFoodDateInput')?.value || getTodayIso();
        const mealType = document.getElementById('otherFoodMealSelect')?.value || 'pietus';
        const eatenAt = (document.getElementById('otherFoodTimeInput')?.value || '').trim();
        const dayRec = ensurePersonDayRecord(personId, dateIso);
        const nowIso = new Date().toISOString();

        for (const it of reviewItems) {
            dayRec.meals.push({
                id: 'meal_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
                mealType,
                source: it.source || 'other',
                eatenAt,
                name: `${it.name} (${it.grams} g)`,
                grams: it.grams,
                kcal: Math.round(Number(it.kcal) || 0),
                protein: Number((Number(it.protein) || 0).toFixed(1)),
                carbs: Number((Number(it.carbs) || 0).toFixed(1)),
                fat: Number((Number(it.fat) || 0).toFixed(1)),
                fiber: Number((Number(it.fiber) || 0).toFixed(1)),
                sugar: Number((Number(it.sugar) || 0).toFixed(1)),
                createdAt: nowIso
            });
        }

        saveJson(KEY_DIARY, diaryStore);
        const person = people.find((p) => p.id === personId);
        const totalKcal = Math.round(sumMealList(reviewItems).kcal);

        reviewItems = [];
        clearSelectedSides();
        renderOtherFoodReviewTable();
        const textInp = document.getElementById('otherFoodTextInput');
        if (textInp) textInp.value = '';
        clearUploadedPhoto();

        notify(`✅ Išsaugota (~${totalKcal} kcal${eatenAt ? `, ${eatenAt}` : ''}) į ${getPersonFullName(person)} dienoraštį (${dateIso})!`);
    }

    function handlePhotoSelected(file) {
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) {
            notify('⚠️ Nuotrauka per didelė (maks. 8 MB).');
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = String(e.target.result || '');
            const commaIdx = dataUrl.indexOf(',');
            if (commaIdx > 0) {
                uploadedPhotoBase64 = dataUrl.slice(commaIdx + 1);
                uploadedPhotoMime = file.type || 'image/jpeg';
                const img = document.getElementById('foodPhotoPreview');
                const placeholder = document.getElementById('photoPlaceholder');
                const clearBtn = document.getElementById('clearFoodPhotoBtn');
                if (img) {
                    img.src = dataUrl;
                    img.classList.remove('hidden');
                }
                placeholder?.classList.add('hidden');
                clearBtn?.classList.remove('hidden');
            }
        };
        reader.readAsDataURL(file);
    }

    function clearUploadedPhoto() {
        uploadedPhotoBase64 = null;
        uploadedPhotoMime = null;
        const inp = document.getElementById('foodPhotoInput');
        if (inp) inp.value = '';
        const img = document.getElementById('foodPhotoPreview');
        if (img) {
            img.src = '';
            img.classList.add('hidden');
        }
        document.getElementById('photoPlaceholder')?.classList.remove('hidden');
        document.getElementById('clearFoodPhotoBtn')?.classList.add('hidden');
    }

    // ===== 6, 7, 8. ASMENINĖ STATISTIKA, POREIKIAI IR AI PATARĖJAS =====
    function renderPersonWorkspace() {
        const person = getActivePerson();
        const workspace = document.getElementById('personWorkspace');
        if (!person || !workspace) return;

        const age = getPersonAge(person);
        const actLabel = (ACTIVITY_LABELS[person.activity] || ACTIVITY_LABELS.vidutinis).label;

        const avatarEl = document.getElementById('pwAvatar');
        if (avatarEl) avatarEl.textContent = getPersonInitials(person);

        const nameEl = document.getElementById('pwFullName');
        if (nameEl) nameEl.textContent = getPersonFullName(person);

        const ageBadge = document.getElementById('pwAgeGroupBadge');
        if (ageBadge) {
            ageBadge.textContent = age < 18 ? 'Vaikas / paauglys (< 18 m.)' : 'Suaugęs (18+ m.)';
            ageBadge.className = `age-group-badge ${age < 18 ? 'is-minor' : 'is-adult'}`;
        }

        const metaEl = document.getElementById('pwMetaLine');
        if (metaEl) {
            metaEl.textContent = `${age} m. • Ūgis: ${person.heightCm} cm • Svoris: ${person.weightKg} kg • ${actLabel}`;
        }

        const dateInput = document.getElementById('statsDateInput');
        if (dateInput && dateInput.value !== statsSelectedDate) {
            dateInput.value = statsSelectedDate;
        }

        renderDailyStatsAndDiary(person);
        renderTrendStats(person);
        renderNutritionNeedsPanel(person);
        renderAdvisorPanel(person);
    }

    function renderDailyStatsAndDiary(person) {
        const dayRec = getPersonDayRecord(person.id, statsSelectedDate);
        const totals = sumMealList(dayRec.meals);
        const needs = calculateNutritionNeeds(person);
        const targets = needs.targetsForBars;

        // 1. KPI kortelės su progreso juostomis
        const kpiGrid = document.getElementById('dailyStatsKpiGrid');
        if (kpiGrid) {
            const kpis = [
                { icon: '🔥', label: 'Kalorijos', val: `${Math.round(totals.kcal)} kcal`, pct: Math.min(100, Math.round((totals.kcal / (targets.kcal || 2000)) * 100)), sub: needs.isMinor ? `Orientacinis fonas: ~${needs.referenceKcalRange} kcal` : `Orientacinė norma: ${targets.kcal} kcal`, color: 'bar-green' },
                { icon: '🥩', label: 'Baltymai', val: `${totals.protein.toFixed(1)} g`, pct: Math.min(100, Math.round((totals.protein / (targets.protein || 75)) * 100)), sub: `Orientacinis tikslas: ~${targets.protein} g`, color: 'bar-emerald' },
                { icon: '🌾', label: 'Angliavandeniai', val: `${totals.carbs.toFixed(1)} g`, pct: Math.min(100, Math.round((totals.carbs / (targets.carbs || 250)) * 100)), sub: `Orientacinis tikslas: ~${targets.carbs} g`, color: 'bar-amber' },
                { icon: '🥑', label: 'Riebalai', val: `${totals.fat.toFixed(1)} g`, pct: Math.min(100, Math.round((totals.fat / (targets.fat || 70)) * 100)), sub: `Orientacinis tikslas: ~${targets.fat} g`, color: 'bar-yellow' },
                { icon: '🥦', label: 'Skaidulos', val: `${totals.fiber.toFixed(1)} g`, pct: Math.min(100, Math.round((totals.fiber / (targets.fiber || 25)) * 100)), sub: `Rekomenduojama: ~${targets.fiber} g`, color: 'bar-teal' },
                { icon: '🍯', label: 'Cukrus', val: `${totals.sugar.toFixed(1)} g`, pct: Math.min(100, Math.round((totals.sugar / 50) * 100)), sub: 'Rekomenduojama riboti pridėtinį cukrų', color: 'bar-rose' }
            ];

            kpiGrid.innerHTML = kpis.map((k) => `
                <div class="stat-kpi-card">
                    <div class="stat-kpi-top">
                        <span>${k.icon} ${k.label}</span>
                        <span class="stat-kpi-pct">${k.pct}%</span>
                    </div>
                    <div class="stat-kpi-val">${k.val}</div>
                    <div class="stat-progress-track">
                        <div class="stat-progress-fill ${k.color}" style="width: ${k.pct}%"></div>
                    </div>
                    <div class="stat-kpi-sub">${k.sub}</div>
                </div>
            `).join('');
        }

        // 2. Vandens sekimas
        const waterLabel = document.getElementById('waterTotalLabel');
        const waterBar = document.getElementById('waterProgressBar');
        const waterHint = document.getElementById('waterGoalHint');
        const waterPct = Math.min(100, Math.round((dayRec.waterMl / (needs.waterMl || 2000)) * 100));
        if (waterLabel) waterLabel.textContent = `${dayRec.waterMl} ml / ${needs.waterMl} ml`;
        if (waterBar) waterBar.style.width = `${waterPct}%`;
        if (waterHint) waterHint.textContent = `Orientacinis vandens kiekis pagal kūno svorį (~35 ml/kg): ${needs.waterMl} ml (${waterPct}%)`;

        // 3. Makroelementų SVG donut diagrama
        const donutEl = document.getElementById('macroDonutContainer');
        if (donutEl) {
            const pKcal = totals.protein * 4;
            const cKcal = totals.carbs * 4;
            const fKcal = totals.fat * 9;
            const sumKcal = pKcal + cKcal + fKcal;

            if (sumKcal <= 0) {
                donutEl.innerHTML = '<p class="muted-hint">Šią dieną dar nėra įrašytų valgių – įtraukite patiekalus iš valgyklos arba „Kitas maistas“ skilties.</p>';
            } else {
                const pPct = Math.round((pKcal / sumKcal) * 100);
                const cPct = Math.round((cKcal / sumKcal) * 100);
                const fPct = Math.max(0, 100 - pPct - cPct);

                const circ = 2 * Math.PI * 42;
                const pDash = (pPct / 100) * circ;
                const cDash = (cPct / 100) * circ;
                const fDash = (fPct / 100) * circ;

                donutEl.innerHTML = `
                    <div class="donut-flex">
                        <svg viewBox="0 0 110 110" width="120" height="120" class="macro-donut-svg">
                            <circle cx="55" cy="55" r="42" fill="none" stroke="#E2ECE6" stroke-width="14"/>
                            <circle cx="55" cy="55" r="42" fill="none" stroke="#2E7D5B" stroke-width="14"
                                stroke-dasharray="${pDash} ${circ}" stroke-dashoffset="0" transform="rotate(-90 55 55)"/>
                            <circle cx="55" cy="55" r="42" fill="none" stroke="#F59E0B" stroke-width="14"
                                stroke-dasharray="${cDash} ${circ}" stroke-dashoffset="${-pDash}" transform="rotate(-90 55 55)"/>
                            <circle cx="55" cy="55" r="42" fill="none" stroke="#52B788" stroke-width="14"
                                stroke-dasharray="${fDash} ${circ}" stroke-dashoffset="${-(pDash + cDash)}" transform="rotate(-90 55 55)"/>
                            <text x="55" y="53" text-anchor="middle" font-size="15" font-weight="800" fill="#163A2A">${Math.round(totals.kcal)}</text>
                            <text x="55" y="67" text-anchor="middle" font-size="10" font-weight="700" fill="#4B6658">kcal</text>
                        </svg>
                        <div class="donut-legend">
                            <div class="legend-row"><span class="dot-swatch" style="background:#2E7D5B"></span><span>Baltymai: <strong>${pPct}%</strong> (${totals.protein.toFixed(1)} g)</span></div>
                            <div class="legend-row"><span class="dot-swatch" style="background:#F59E0B"></span><span>Angliavandeniai: <strong>${cPct}%</strong> (${totals.carbs.toFixed(1)} g)</span></div>
                            <div class="legend-row"><span class="dot-swatch" style="background:#52B788"></span><span>Riebalai: <strong>${fPct}%</strong> (${totals.fat.toFixed(1)} g)</span></div>
                        </div>
                    </div>
                `;
            }
        }

        // 4. Dienos valgių dienoraštis (sugrupuotas pagal valgymą)
        const countBadge = document.getElementById('diaryDayMealsCount');
        if (countBadge) countBadge.textContent = `${dayRec.meals.length} įraš.`;

        const listEl = document.getElementById('diaryMealsList');
        if (listEl) {
            if (dayRec.meals.length === 0) {
                listEl.innerHTML = `<div class="diary-empty-box">Šią dieną (${statsSelectedDate}) maisto įrašų dar nėra. Galite perkelti patiekalus iš <strong>Valgyklos meniu</strong> arba pridėti per <strong>Kitas maistas</strong>.</div>`;
                return;
            }

            const order = ['pusryciai', 'valgykla', 'pietus', 'vakariene', 'uzkandziai'];
            const grouped = {};
            for (const m of dayRec.meals) {
                const k = m.mealType || 'pietus';
                if (!grouped[k]) grouped[k] = [];
                grouped[k].push(m);
            }

            listEl.innerHTML = order
                .filter((k) => grouped[k] && grouped[k].length > 0)
                .map((k) => {
                    const meta = MEAL_LABELS[k] || { icon: '🍽️', name: k };
                    const groupTotals = sumMealList(grouped[k]);
                    return `
                        <div class="diary-meal-group">
                            <div class="diary-meal-group-head">
                                <strong>${meta.icon} ${meta.name}</strong>
                                <span class="meal-group-totals">
                                    🔥 ${Math.round(groupTotals.kcal)} kcal • B: ${groupTotals.protein.toFixed(1)}g • A: ${groupTotals.carbs.toFixed(1)}g • R: ${groupTotals.fat.toFixed(1)}g • Sk: ${groupTotals.fiber.toFixed(1)}g
                                </span>
                            </div>
                            <div class="diary-meal-items">
                                ${grouped[k].map((it) => {
                                    const timeStr = (it.eatenAt || '').trim();
                                    const hourNum = timeStr ? parseInt(timeStr.split(':')[0], 10) : null;
                                    const isLate = hourNum !== null && !isNaN(hourNum) && hourNum >= 21;
                                    return `
                                    <div class="diary-meal-row">
                                        <div class="diary-meal-name">
                                            ${timeStr ? `<span class="meal-time-pill ${isLate ? 'is-late' : ''}" title="Valgymo laikas">🕒 ${escapeHtml(timeStr)}</span>` : ''}
                                            <span>${escapeHtml(it.name)}</span>
                                            ${it.source === 'canteen' ? `<span class="source-pill">🏫 Valgykla (${escapeHtml(it.sourceDay || '')})</span>` : ''}
                                        </div>
                                        <div class="diary-meal-macros">
                                            <span><strong>${Math.round(it.kcal)} kcal</strong></span>
                                            <span>B ${Number(it.protein).toFixed(1)}g</span>
                                            <span>A ${Number(it.carbs).toFixed(1)}g</span>
                                            <span>R ${Number(it.fat).toFixed(1)}g</span>
                                            <span>Sk ${Number(it.fiber).toFixed(1)}g</span>
                                            <button type="button" class="btn-del-meal" data-del-meal-id="${escapeHtml(it.id)}" title="Pašalinti įrašą">✕</button>
                                        </div>
                                    </div>
                                `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }).join('');

            listEl.querySelectorAll('[data-del-meal-id]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const mealId = btn.getAttribute('data-del-meal-id');
                    const rec = ensurePersonDayRecord(person.id, statsSelectedDate);
                    rec.meals = rec.meals.filter((m) => m.id !== mealId);
                    saveJson(KEY_DIARY, diaryStore);
                    renderPeopleSection();
                    notify('Įrašas pašalintas iš dienoraščio.');
                });
            });
        }
    }

    function renderTrendStats(person) {
        const avgRow = document.getElementById('trendAveragesRow');
        const chartBox = document.getElementById('trendBarChartContainer');
        const summaryText = document.getElementById('trendSummaryText');
        if (!avgRow || !chartBox) return;

        const days = [];
        for (let i = statsTrendPeriod - 1; i >= 0; i--) {
            const iso = shiftIsoDate(statsSelectedDate, -i);
            const rec = getPersonDayRecord(person.id, iso);
            const totals = sumMealList(rec.meals);
            days.push({ iso, kcal: Math.round(totals.kcal), protein: totals.protein, fiber: totals.fiber, waterMl: rec.waterMl, hasData: rec.meals.length > 0 });
        }

        const loggedDays = days.filter((d) => d.hasData);
        const loggedCount = loggedDays.length;
        const avgKcal = loggedCount ? Math.round(loggedDays.reduce((s, d) => s + d.kcal, 0) / loggedCount) : 0;
        const avgProt = loggedCount ? (loggedDays.reduce((s, d) => s + d.protein, 0) / loggedCount).toFixed(1) : '0.0';
        const avgFib = loggedCount ? (loggedDays.reduce((s, d) => s + d.fiber, 0) / loggedCount).toFixed(1) : '0.0';
        const avgWater = Math.round(days.reduce((s, d) => s + d.waterMl, 0) / days.length);

        if (summaryText) {
            summaryText.textContent = `Paskutinių ${statsTrendPeriod} dienų suvestinė (užfiksuota ${loggedCount} iš ${statsTrendPeriod} d. su maisto įrašais).`;
        }

        avgRow.innerHTML = `
            <div class="trend-avg-pill"><span>Vid. kalorijos (įrašytų d.)</span><strong>${avgKcal} kcal</strong></div>
            <div class="trend-avg-pill"><span>Vid. baltymai</span><strong>${avgProt} g</strong></div>
            <div class="trend-avg-pill"><span>Vid. skaidulos</span><strong>${avgFib} g</strong></div>
            <div class="trend-avg-pill"><span>Vid. vanduo</span><strong>${avgWater} ml</strong></div>
        `;

        const maxKcal = Math.max(500, ...days.map((d) => d.kcal));
        chartBox.innerHTML = `
            <div class="bar-chart-grid ${statsTrendPeriod === 30 ? 'is-monthly' : ''}">
                ${days.map((d) => {
                    const hPct = Math.max(4, Math.round((d.kcal / maxKcal) * 100));
                    const isSelected = d.iso === statsSelectedDate;
                    return `
                        <button type="button" class="bar-col-btn ${isSelected ? 'is-selected' : ''}" data-pick-trend-date="${d.iso}" title="${d.iso}: ${d.kcal} kcal, B: ${d.protein.toFixed(1)} g, Vanduo: ${d.waterMl} ml">
                            <span class="bar-val-top">${d.kcal > 0 ? d.kcal : ''}</span>
                            <div class="bar-track-v">
                                <div class="bar-fill-v ${d.kcal > 0 ? 'has-val' : ''}" style="height: ${hPct}%"></div>
                            </div>
                            <span class="bar-date-lbl">${formatShortDateLt(d.iso)}</span>
                        </button>
                    `;
                }).join('')}
            </div>
        `;

        chartBox.querySelectorAll('[data-pick-trend-date]').forEach((btn) => {
            btn.addEventListener('click', () => {
                statsSelectedDate = btn.getAttribute('data-pick-trend-date');
                renderPersonWorkspace();
            });
        });
    }

    function renderNutritionNeedsPanel(person) {
        const box = document.getElementById('nutritionNeedsContainer');
        if (!box) return;
        const needs = calculateNutritionNeeds(person);
        if (!needs) return;

        if (needs.isMinor) {
            box.innerHTML = `
                <div class="needs-minor-banner">
                    <div class="minor-icon">🌱</div>
                    <div>
                        <span class="section-eyebrow">Vaikų ir paauglių mitybos gairės (${needs.age} m.)</span>
                        <h3>Subalansuota mityba augančiam organizmui</h3>
                        <p>
                            <strong>Svarbu:</strong> vaikams ir paaugliams iki 18 metų <strong>nėra taikomos suaugusiųjų svorio metimo skaičiuoklės ar kalorijų deficito rekomendacijos</strong>. Augančiam organizmui būtina įvairi, visavertė mityba, o individualius mitybos poreikius turėtų įvertinti kvalifikuotas specialistas (gydytojas dietologas arba šeimos gydytojas).
                        </p>
                    </div>
                </div>
                <div class="needs-principles-grid">
                    <div class="needs-principle-card">
                        <span>🥦</span>
                        <h4>Daržovės ir vaisiai kasdien</h4>
                        <p>Stenkitės, kad pusę pietų ir vakarienės lėkštės sudarytų daržovės, o užkandžiams rinkitės šviežius vaisius ar uogas.</p>
                    </div>
                    <div class="needs-principle-card">
                        <span>🐟</span>
                        <h4>Įvairūs baltymų šaltiniai</h4>
                        <p>Derinkite paukštieną, žuvį, kiaušinius, varškę, jogurtą bei ankštinius (lęšius, pupeles, avinžirnius).</p>
                    </div>
                    <div class="needs-principle-card">
                        <span>🌾</span>
                        <h4>Viso grūdo energija</h4>
                        <p>Grikiai, avižinė košė, rudieji ryžiai ir ruginė duona suteikia tolygios energijos pamokoms bei sportui (~${needs.referenceFiberRange} g skaidulų per dieną).</p>
                    </div>
                    <div class="needs-principle-card">
                        <span>💧</span>
                        <h4>Vanduo ir reguliarūs valgiai</h4>
                        <p>Orientacinis skysčių kiekis pagal svorį: ~<strong>${needs.waterMl} ml</strong> vandens per dieną. Valgykite reguliariai 3 pagrindinius valgius ir 1–2 užkandžius.</p>
                    </div>
                </div>
            `;
        } else {
            box.innerHTML = `
                <div class="card-head-row" style="margin-bottom: 16px;">
                    <div>
                        <span class="section-eyebrow">Suaugusiųjų mitybos poreikių skaičiuoklė (${needs.age} m.)</span>
                        <h3>Orientaciniai dienos mitybos poreikiai (Mifflin-St Jeor)</h3>
                        <p class="muted-hint">Apskaičiuota pagal ūgį (${person.heightCm} cm), svorį (${person.weightKg} kg), amžių (${needs.age} m.) ir aktyvumą (${needs.activityLabel}). Tai orientaciniai palaikymo rodikliai, o ne medicininė norma.</p>
                    </div>
                </div>
                <div class="adult-needs-grid">
                    <div class="adult-need-box"><span>Bazinė apykaita (BMR)</span><strong>${needs.bmr} kcal</strong></div>
                    <div class="adult-need-box highlight"><span>Orientacinis dienos poreikis</span><strong>${needs.tdee} kcal</strong></div>
                    <div class="adult-need-box"><span>🥩 Baltymai (~19%)</span><strong>${needs.proteinG} g</strong></div>
                    <div class="adult-need-box"><span>🌾 Angliavandeniai (~53%)</span><strong>${needs.carbsG} g</strong></div>
                    <div class="adult-need-box"><span>🥑 Riebalai (~28%)</span><strong>${needs.fatG} g</strong></div>
                    <div class="adult-need-box"><span>🥦 Skaidulos / 💧 Vanduo</span><strong>${needs.fiberG} g / ${needs.waterMl} ml</strong></div>
                </div>
            `;
        }
    }

    function buildAnonymizedDiarySummary(person) {
        const age = getPersonAge(person);
        const daysData = [];
        for (let i = 6; i >= 0; i--) {
            const iso = shiftIsoDate(statsSelectedDate, -i);
            const rec = getPersonDayRecord(person.id, iso);
            if (rec.meals.length > 0 || rec.waterMl > 0) {
                const totals = sumMealList(rec.meals);
                daysData.push({
                    date: iso,
                    waterMl: rec.waterMl,
                    totals: {
                        kcal: Math.round(totals.kcal),
                        protein: Number(totals.protein.toFixed(1)),
                        carbs: Number(totals.carbs.toFixed(1)),
                        fat: Number(totals.fat.toFixed(1)),
                        fiber: Number(totals.fiber.toFixed(1)),
                        sugar: Number(totals.sugar.toFixed(1))
                    },
                    meals: rec.meals.map((m) => ({
                        mealType: m.mealType,
                        eatenAt: m.eatenAt || null,
                        name: m.name,
                        kcal: m.kcal,
                        protein: m.protein,
                        fiber: m.fiber,
                        sugar: m.sugar || 0
                    }))
                });
            }
        }

        // Suskaičiuojame valgymo laikų suvestinę
        const allTimedMeals = daysData.flatMap((d) => d.meals).filter((m) => m.eatenAt);
        const lateMeals = allTimedMeals.filter((m) => {
            const h = parseInt(String(m.eatenAt).split(':')[0], 10);
            return !isNaN(h) && h >= 21;
        });
        const morningMeals = allTimedMeals.filter((m) => {
            const h = parseInt(String(m.eatenAt).split(':')[0], 10);
            return !isNaN(h) && h >= 5 && h <= 10;
        });
        const sortedTimes = allTimedMeals.map((m) => m.eatenAt).sort();

        // Privatumas: JOKIO vardo, pavardės ar gimimo datos!
        return {
            ageGroup: age < 18 ? 'vaikas_arba_paauglys_iki_18' : 'suauges_18_plius',
            ageYears: age,
            activityLevel: (ACTIVITY_LABELS[person.activity] || ACTIVITY_LABELS.vidutinis).label,
            analyzedDaysCount: daysData.length,
            mealTimingSummary: {
                timedMealsCount: allTimedMeals.length,
                earliestMealTime: sortedTimes[0] || null,
                latestMealTime: sortedTimes[sortedTimes.length - 1] || null,
                morningMealsCount: morningMeals.length,
                lateMealsAfter21Count: lateMeals.length,
                lateMealsNames: lateMeals.map((m) => `${m.name} (${m.eatenAt})`)
            },
            days: daysData
        };
    }

    function renderAdvisorPanel(person) {
        const container = document.getElementById('advisorResultsContainer');
        if (!container) return;
        const cached = advisorCache[person.id];
        if (!cached) {
            container.innerHTML = `
                <div class="tracker-card muted-empty-card">
                    Paspauskite <strong>„Gauti AI mitybos patarimus“</strong> viršuje, kad AI išanalizuotų užfiksuotą <strong>${escapeHtml(getPersonFullName(person))}</strong> maisto dienoraštį.
                </div>
            `;
            return;
        }
        const a = cached.advice || {};
        const dt = cached.analyzedAt ? new Date(cached.analyzedAt).toLocaleString('lt-LT') : '';
        const sourceLabel = cached.isLocalFallback
            ? 'Automatinė duomenų suvestinė (AI API serveryje dar nesukonfigūruota)'
            : `AI patarėjas (${cached.model || 'AI API'}) • ${dt}`;

        container.innerHTML = `
            <div class="tracker-card advisor-result-card">
                <div class="advisor-meta-strip">
                    <span>${cached.isLocalFallback ? '📊' : '🤖'} ${escapeHtml(sourceLabel)}</span>
                    ${cached.isLocalFallback ? '<button type="button" class="btn btn-outline btn-xs" id="advisorOpenApiBtn">🔑 Prijungti AI API</button>' : ''}
                </div>

                <div class="advisor-section-box">
                    <h4>📋 Bendra užfiksuotos mitybos apžvalga</h4>
                    <p>${escapeHtml(a.apzvalga || '')}</p>
                </div>

                ${a.valgymoLaikasIrRezimas ? `
                <div class="advisor-section-box box-warn">
                    <h4>🕒 Valgymo laikas ir režimas</h4>
                    <p>${escapeHtml(a.valgymoLaikasIrRezimas)}</p>
                </div>` : ''}

                <div class="advisor-two-col">
                    <div class="advisor-section-box">
                        <h4>⚖️ Mitybos įvairovė ir balansas</h4>
                        <p>${escapeHtml(a.balansas || '')}</p>
                    </div>
                    <div class="advisor-section-box">
                        <h4>🥗 Baltymai, skaidulos ir daržovės</h4>
                        <p>${escapeHtml(a.baltymaiSkaidulosDarzoves || '')}</p>
                    </div>
                </div>

                <div class="advisor-two-col">
                    <div class="advisor-section-box box-warn">
                        <h4>🔍 Kokių maistinių medžiagų gali trūkti</h4>
                        <ul class="styled-list">${(a.trukumai || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('') || '<li>Reikšmingų trūkumų užfiksuotuose duomenyse nepastebėta.</li>'}</ul>
                    </div>
                    <div class="advisor-section-box box-good">
                        <h4>🍽️ Ką įtraukti į kitus valgius</h4>
                        <ul class="styled-list">${(a.kituValgiuIdejos || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
                    </div>
                </div>

                <div class="advisor-section-box">
                    <h4>💡 Praktiniai sveikos mitybos pasiūlymai</h4>
                    <ul class="styled-list">${(a.praktiniaiPasiulymai || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
                </div>

                <div class="privacy-note-bar" style="margin-top: 14px;">
                    <span>ℹ️</span>
                    <span>${escapeHtml(a.duomenuPastaba || 'Patarimai parengti tik pagal užfiksuotus dienoraščio duomenis. Tai nėra medicininė diagnozė ar gydymo rekomendacija.')}</span>
                </div>
            </div>
        `;

        document.getElementById('advisorOpenApiBtn')?.addEventListener('click', openApiConfigModal);
    }

    function buildLocalGroundedSummary(summary) {
        const days = summary.days || [];
        const totalMeals = days.reduce((s, d) => s + d.meals.length, 0);
        const avgProt = days.length ? (days.reduce((s, d) => s + d.totals.protein, 0) / days.length) : 0;
        const avgFib = days.length ? (days.reduce((s, d) => s + d.totals.fiber, 0) / days.length) : 0;
        const avgKcal = days.length ? Math.round(days.reduce((s, d) => s + d.totals.kcal, 0) / days.length) : 0;
        const avgWater = days.length ? Math.round(days.reduce((s, d) => s + d.waterMl, 0) / days.length) : 0;

        const allMeals = days.flatMap((d) => d.meals);
        const allMealNames = allMeals.map((m) => m.name.toLowerCase()).join(' ');
        const hasVeg = /(salot|agurk|pomidor|mork|kopūst|brokol|burok|cukinij|daržov|paprik)/.test(allMealNames);
        const hasFishOrLegumes = /(žuv|lašiš|menk|tun|lęš|pupel|avinžirn|žirn)/.test(allMealNames);
        const hasFastOrSweet = /(cinamon|bandel|submarin|cheeseburger|burger|big mac|nagets|fri|hotdog|dešrain|kebab|pica|kibin|čeburek|spurg|kruasan|snickers|twix|mars|čips|traškuč|guminuk|rollton|energetin|kola|cola|limonad|milkshake)/.test(allMealNames);
        const avgSugar = days.length ? (days.reduce((s, d) => s + (d.totals.sugar || 0), 0) / days.length) : 0;

        // Valgymo laiko analizė
        const timing = summary.mealTimingSummary || {};
        let timingAdvice = '';
        if (!timing.timedMealsCount) {
            timingAdvice = 'Užfiksuotuose įrašuose dar nenurodytas valgymo laikas. Pasirinkite laiką (pvz., 08:00, 12:30, 19:00), kad asistentas galėtų įvertinti jūsų valgymo režimą.';
        } else {
            const parts = [];
            parts.push(`Užfiksuoti valgymo laikai nuo ${timing.earliestMealTime} iki ${timing.latestMealTime}.`);
            if (timing.morningMealsCount === 0) {
                parts.push('Nepastebėta rytinio valgio (iki 10:30) – pusryčiai padeda palaikyti stabilią energiją ir susikaupimą pamokose.');
            } else {
                parts.push('Puiku, kad užfiksuotas rytinis valgis!');
            }
            if (timing.lateMealsAfter21Count > 0) {
                parts.push(`Pastebėta ${timing.lateMealsAfter21Count} vėlyvų valgių po 21:00 (${(timing.lateMealsNames || []).slice(0, 3).join(', ')}) – vėlyvas, ypač saldus ar riebus maistas prieš miegą apsunkina virškinimą ir prastina poilsį. Vakarienę geriau planuoti 2–3 val. iki miego.`);
            } else {
                parts.push('Vėlyvų valgių po 21:00 neužfiksuota – tai palanku geram miegui ir virškinimui.');
            }
            timingAdvice = parts.join(' ');
        }

        const trukumai = [];
        if (avgFib < 20) trukumai.push(`Skaidulų vidurkis užfiksuotomis dienomis yra ${avgFib.toFixed(1)} g – verta dažniau įtraukti daržovių, kruopų (grikių, avižų) ir ruginės duonos.`);
        if (avgProt < 55) trukumai.push(`Baltymų vidurkis siekia ${avgProt.toFixed(1)} g per dieną – jei neužfiksavote visų valgių, papildykite dienoraštį, o kituose valgiuose įtraukite žuvies, kiaušinių, varškės ar ankštinių.`);
        if (!hasVeg) trukumai.push('Užfiksuotuose įrašuose nerasta šviežių daržovių ar salotų.');
        if (hasFastOrSweet || avgSugar > 45) trukumai.push(`Užfiksuota greito maisto arba saldesnių kepinių/gėrimų (vid. cukrus: ${avgSugar.toFixed(1)} g/d.) – juos geriau derinti su šviežiomis daržovėmis, pilno grūdo garnyrais (grikiais, rudaisiais ryžiais) ir vandeniu.`);
        if (avgWater < 1200) trukumai.push(`Užfiksuotas vandens kiekis vidutiniškai ${avgWater} ml – nepamirškite reguliariai gerti vandens.`);

        return {
            apzvalga: `Per paskutines 7 dienas užfiksuota ${days.length} d. (${totalMeals} maisto įrašų). Vidutiniškai per užfiksuotą dieną suvartota ~${avgKcal} kcal, ${avgProt.toFixed(1)} g baltymų, ${avgFib.toFixed(1)} g skaidulų ir ${avgSugar.toFixed(1)} g cukraus.`,
            valgymoLaikasIrRezimas: timingAdvice,
            balansas: hasFastOrSweet
                ? 'Dienoraštyje yra greito ar saldaus maisto (pvz., bandelių, mėsainių ar užkandžių) – retkarčiais tai normalu, tačiau likusius dienos valgius verta papildyti daržovėmis, grikiais/ryžiais ir kokybiškais baltymais.'
                : hasFishOrLegumes
                    ? 'Užfiksuotuose valgiuose matomi įvairesni baltymų šaltiniai (žuvis arba ankštiniai).'
                    : 'Užfiksuotuose valgiuose dar nepastebėta žuvies arba ankštinių produktų – juos verta įtraukti dėl didesnės įvairovės.',
            trukumai,
            baltymaiSkaidulosDarzoves: `Baltymų vidurkis: ${avgProt.toFixed(1)} g/d., skaidulų: ${avgFib.toFixed(1)} g/d. Daržovės/salotos užfiksuotos: ${hasVeg ? 'taip' : 'dar neužfiksuotos'}.`,
            kituValgiuIdejos: [
                'Šviežių daržovių salotos su alyvuogių aliejumi prie pagrindinio patiekalo',
                'Grikiai arba viso grūdo kruopos su orkaitėje kepta žuvimi ar vištiena',
                'Natūralus graikiškas jogurtas su uogomis arba šviežias obuolys užkandžiui'
            ],
            praktiniaiPasiulymai: [
                'Prie kiekvieno pagrindinio valgio įtraukite bent saują šviežių ar troškintų daržovių.',
                'Saldžius gėrimus keiskite stalo vandeniu arba nesaldinta arbata.',
                summary.ageYears < 18
                    ? 'Augančiam organizmui svarbiausia reguliarūs, įvairūs valgiai – individualius poreikius visada įvertina kvalifikuotas specialistas.'
                    : 'Palaikykite reguliarų valgymo ritmą ir įvairius baltymų bei skaidulų šaltinius.'
            ],
            duomenuPastaba: `Suvestinė parengta tik pagal ${days.length} užfiksuotas dienas. Norėdami išsamios dirbtinio intelekto analizės, sukonfigūruokite AI API raktą serveryje. Tai nėra medicininė diagnozė.`
        };
    }

    async function runNutritionAdvisor() {
        const person = getActivePerson();
        if (!person) {
            notify('⚠️ Pirmiausia pasirinkite žmogų.');
            return;
        }
        const summary = buildAnonymizedDiarySummary(person);
        if (summary.analyzedDaysCount === 0) {
            notify('⚠️ Šio žmogaus maisto dienoraštis dar tuščias. Pirmiausia įrašykite bent kelis valgius!');
            return;
        }

        const loadingBox = document.getElementById('advisorLoadingBox');
        loadingBox?.classList.remove('hidden');

        try {
            const resp = await fetch(`${getApiBase()}/api/nutrition-advisor`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ summary })
            });
            const data = await resp.json();
            loadingBox?.classList.add('hidden');

            if (!resp.ok || !data.ok) {
                if (data.error === 'AI_API_NOT_CONFIGURED') {
                    advisorCache[person.id] = {
                        analyzedAt: new Date().toISOString(),
                        isLocalFallback: true,
                        advice: buildLocalGroundedSummary(summary)
                    };
                    saveJson(KEY_ADVISOR_CACHE, advisorCache);
                    renderAdvisorPanel(person);
                    notify('ℹ️ AI API nesukonfigūruota – parodyta duomenimis pagrįsta suvestinė.');
                    return;
                }
                throw new Error(data.message || 'AI patarėjo klaida');
            }

            advisorCache[person.id] = {
                analyzedAt: data.analyzedAt || new Date().toISOString(),
                provider: data.provider,
                model: data.model,
                isLocalFallback: false,
                advice: data.advice
            };
            saveJson(KEY_ADVISOR_CACHE, advisorCache);
            renderAdvisorPanel(person);
            notify('✅ AI mitybos patarimai sėkmingai parengti!');
        } catch (err) {
            loadingBox?.classList.add('hidden');
            advisorCache[person.id] = {
                analyzedAt: new Date().toISOString(),
                isLocalFallback: true,
                advice: buildLocalGroundedSummary(summary)
            };
            saveJson(KEY_ADVISOR_CACHE, advisorCache);
            renderAdvisorPanel(person);
            notify(`ℹ️ Serverio AI nepasiekiamas – parodyta duomenimis pagrįsta suvestinė.`);
        }
    }

    function openApiConfigModal() {
        if (window.SchoolCanteenBridge?.checkServerApiStatus) {
            window.SchoolCanteenBridge.checkServerApiStatus();
        }
        document.getElementById('apiConfigModal')?.classList.remove('hidden');
    }

    function closeApiConfigModal() {
        document.getElementById('apiConfigModal')?.classList.add('hidden');
    }

    // ===== INICIALIZACIJA =====
    function initTracker() {
        const todayIso = getTodayIso();
        const now = new Date();
        const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const canteenDate = document.getElementById('canteenDiaryDateInput');
        if (canteenDate) canteenDate.value = todayIso;
        const otherDate = document.getElementById('otherFoodDateInput');
        if (otherDate) otherDate.value = todayIso;
        const otherTime = document.getElementById('otherFoodTimeInput');
        if (otherTime) otherTime.value = nowTime;
        const statsDate = document.getElementById('statsDateInput');
        if (statsDate) statsDate.value = todayIso;

        // 1. Pagrindinės navigacijos skirtukai
        document.querySelectorAll('.primary-tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => switchMainSection(btn.getAttribute('data-section')));
        });
        document.getElementById('brandLogoLink')?.addEventListener('click', (e) => {
            e.preventDefault();
            switchMainSection('valgykla');
        });

        // Aktyvaus žmogaus pasirinkimas visuose 3 dropdown'uose
        ['headerActivePersonSelect', 'canteenPersonSelect', 'otherFoodPersonSelect'].forEach((id) => {
            document.getElementById(id)?.addEventListener('change', (e) => {
                setActivePerson(e.target.value, false);
            });
        });

        // 2. Žmonių modalas
        document.getElementById('openAddPersonModalBtn')?.addEventListener('click', () => openPersonModal());
        document.getElementById('emptyStateAddPersonBtn')?.addEventListener('click', () => openPersonModal());
        document.getElementById('canteenQuickAddPersonBtn')?.addEventListener('click', () => openPersonModal());
        document.getElementById('otherFoodAddPersonBtn')?.addEventListener('click', () => openPersonModal());
        document.getElementById('closePersonModalBtn')?.addEventListener('click', closePersonModal);
        document.getElementById('cancelPersonModalBtn')?.addEventListener('click', closePersonModal);
        document.getElementById('savePersonBtn')?.addEventListener('click', savePersonFromModal);
        document.getElementById('personModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'personModal') closePersonModal();
        });

        // Gimimo datos -> amžiaus automatinis sinchronizavimas
        document.getElementById('personBirthDateInput')?.addEventListener('change', (e) => {
            const age = calcAgeFromBirthDate(e.target.value);
            const ageInput = document.getElementById('personAgeInput');
            if (age !== null && ageInput) ageInput.value = String(age);
        });

        // 3. Valgyklos perkėlimo juosta
        document.getElementById('canteenWeekdaySelect')?.addEventListener('change', (e) => {
            const dayId = e.target.value;
            window.SchoolCanteenBridge?.setActiveDayTab?.(dayId, false);
            refreshCanteenDiaryBar();
        });
        document.getElementById('canteenPortionSelect')?.addEventListener('change', refreshCanteenDiaryBar);
        document.getElementById('addCanteenToDiaryBtn')?.addEventListener('click', addCanteenSelectionToDiary);
        window.addEventListener('canteen:updated', refreshCanteenDiaryBar);

        // 4 & 5. Kitas maistas, garnyrai, laiko pasirinkimas ir AI analizė
        document.querySelectorAll('.time-preset-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const tVal = btn.getAttribute('data-time-preset');
                const mVal = btn.getAttribute('data-meal-preset');
                const tInp = document.getElementById('otherFoodTimeInput');
                const mSel = document.getElementById('otherFoodMealSelect');
                if (tInp && tVal) tInp.value = tVal;
                if (mSel && mVal) mSel.value = mVal;
                document.querySelectorAll('.time-preset-btn').forEach((b) => b.classList.toggle('active', b === btn));
            });
        });

        document.querySelectorAll('.side-chip-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const sideName = btn.getAttribute('data-side-name');
                const sideGrams = Number(btn.getAttribute('data-side-grams')) || 150;
                if (!sideName) return;

                if (selectedSides.has(sideName)) {
                    selectedSides.delete(sideName);
                    if (reviewItems.length > 0) {
                        reviewItems = reviewItems.filter((it) => it.sideKey !== sideName);
                        renderOtherFoodReviewTable();
                    }
                } else {
                    selectedSides.set(sideName, { name: sideName, grams: sideGrams });
                    if (reviewItems.length > 0) {
                        reviewItems = mergeSelectedSidesIntoItems(reviewItems);
                        renderOtherFoodReviewTable();
                    }
                }
                updateSelectedSidesUi();
            });
        });

        document.querySelectorAll('[data-food-example]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const ta = document.getElementById('otherFoodTextInput');
                if (ta) ta.value = btn.getAttribute('data-food-example');
                handleAnalyzeFoodLocalDb();
            });
        });
        document.getElementById('analyzeFoodDbBtn')?.addEventListener('click', handleAnalyzeFoodLocalDb);
        document.getElementById('analyzeFoodAiBtn')?.addEventListener('click', () => handleAnalyzeFoodWithAi(false));
        document.getElementById('analyzePhotoAiBtn')?.addEventListener('click', () => handleAnalyzeFoodWithAi(true));
        document.getElementById('dbFoodSearchInput')?.addEventListener('input', (e) => renderDbQuickSearch(e.target.value));
        document.getElementById('foodPhotoInput')?.addEventListener('change', (e) => handlePhotoSelected(e.target.files?.[0]));
        document.getElementById('clearFoodPhotoBtn')?.addEventListener('click', clearUploadedPhoto);
        document.getElementById('addEmptyReviewRowBtn')?.addEventListener('click', () => {
            reviewItems.push({ name: 'Naujas produktas', grams: 100, quantityEstimated: false, estimationNote: '', source: 'manual', kcal: 100, protein: 5, carbs: 10, fat: 3, fiber: 1, sugar: 1 });
            renderOtherFoodReviewTable();
        });
        document.getElementById('cancelOtherFoodReviewBtn')?.addEventListener('click', () => {
            reviewItems = [];
            renderOtherFoodReviewTable();
        });
        document.getElementById('saveOtherFoodToDiaryBtn')?.addEventListener('click', saveReviewedOtherFoodToDiary);

        // 6, 7, 8. Žmogaus darbo sritis
        document.getElementById('pwEditProfileBtn')?.addEventListener('click', () => {
            if (activePersonId) openPersonModal(activePersonId);
        });
        document.getElementById('pwDeleteProfileBtn')?.addEventListener('click', () => {
            if (activePersonId) deletePerson(activePersonId);
        });

        document.querySelectorAll('.person-subtab-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                activePersonSubtab = btn.getAttribute('data-subtab');
                document.querySelectorAll('.person-subtab-btn').forEach((b) => b.classList.toggle('active', b === btn));
                document.querySelectorAll('.person-subpanel').forEach((panel) => {
                    panel.classList.toggle('hidden', panel.id !== `subpanel-${activePersonSubtab}`);
                });
            });
        });

        document.getElementById('statsDateInput')?.addEventListener('change', (e) => {
            if (e.target.value) {
                statsSelectedDate = e.target.value;
                renderPersonWorkspace();
            }
        });
        document.getElementById('statsPrevDayBtn')?.addEventListener('click', () => {
            statsSelectedDate = shiftIsoDate(statsSelectedDate, -1);
            renderPersonWorkspace();
        });
        document.getElementById('statsNextDayBtn')?.addEventListener('click', () => {
            statsSelectedDate = shiftIsoDate(statsSelectedDate, 1);
            renderPersonWorkspace();
        });
        document.getElementById('statsTodayBtn')?.addEventListener('click', () => {
            statsSelectedDate = getTodayIso();
            renderPersonWorkspace();
        });

        document.getElementById('goCanteenFromStatsBtn')?.addEventListener('click', () => switchMainSection('valgykla'));
        document.getElementById('goOtherFoodFromStatsBtn')?.addEventListener('click', () => switchMainSection('kitas-maistas'));

        document.querySelectorAll('[data-water-delta]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const person = getActivePerson();
                if (!person) return;
                const delta = Number(btn.getAttribute('data-water-delta')) || 0;
                const rec = ensurePersonDayRecord(person.id, statsSelectedDate);
                rec.waterMl = Math.max(0, (Number(rec.waterMl) || 0) + delta);
                saveJson(KEY_DIARY, diaryStore);
                renderPersonWorkspace();
            });
        });

        document.querySelectorAll('[data-trend-period]').forEach((btn) => {
            btn.addEventListener('click', () => {
                statsTrendPeriod = Number(btn.getAttribute('data-trend-period')) || 7;
                document.querySelectorAll('[data-trend-period]').forEach((b) => b.classList.toggle('active', b === btn));
                const p = getActivePerson();
                if (p) renderTrendStats(p);
            });
        });

        document.getElementById('runAiAdvisorBtn')?.addEventListener('click', runNutritionAdvisor);

        // AI API modalas
        document.getElementById('apiStatusBtn')?.addEventListener('click', openApiConfigModal);
        document.getElementById('closeApiModalBtn')?.addEventListener('click', closeApiConfigModal);
        document.getElementById('cancelApiModalBtn')?.addEventListener('click', closeApiConfigModal);

        // Pradinis atvaizdavimas
        syncAllPersonSelects();
        switchMainSection(currentSection);
        refreshCanteenDiaryBar();
        window.SchoolCanteenBridge?.checkServerApiStatus?.();
    }

    document.addEventListener('DOMContentLoaded', initTracker);
})();
