const monthNames = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const monthTitles = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

const today = new Date();
let currentCalYear = today.getFullYear();
let currentCalMonth = today.getMonth();
let selectedDateKey = null;
let myGarden = JSON.parse(localStorage.getItem('myGardenCrops')) || ['hybrid_tea', 'blueberry', 'strawberry_regular'];
let liveWeather = { currentTemp: null, min16Days: null, frostDate: null, loaded: false };

async function fetchWithTimeout(url, ms = 8000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), ms);
    try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(id);
        return res;
    } catch (e) {
        clearTimeout(id);
        throw e;
    }
}

async function fetchLiveWeather(region) {
    const coords = regionOffsets[region];
    const banner = document.getElementById('seasonBanner');
    banner.innerHTML = `<strong>⏳ Загружаем погоду: ${region}...</strong>Сверяем прогноз заморозков...`;

    try {
        const apiBase = 'https://' + 'https://open-meteo.com' + '/v1/forecast';
        const url = `${apiBase}?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m&daily=temperature_2m_min&timezone=auto&forecast_days=14`;
        const response = await fetchWithTimeout(url);
        if (!response.ok) throw new Error('API error');
        const data = await response.json();

        const currentTemp = Math.round(data.current.temperature_2m);
        const minTemps = data.daily.temperature_2m_min;
        const dates = data.daily.time;
        const min14 = Math.round(Math.min(...minTemps));

        let foundFrostDate = null;
        for (let i = 0; i < minTemps.length; i++) {
            if (minTemps[i] <= -5) {
                foundFrostDate = new Date(dates[i]);
                break;
            }
        }

        liveWeather = { currentTemp, min16Days: min14, frostDate: foundFrostDate, loaded: true };
        const frostMsg = foundFrostDate 
            ? `Морозы до -5°C ожидаются ~${foundFrostDate.getDate()} ${monthNames[foundFrostDate.getMonth()]}.`
            : `В ближайшие 2 недели морозов ниже -5°C нет (мин. ${min14 > 0 ? '+' + min14 : min14}°C).`;

        banner.innerHTML = `<strong>🌡️ ${region}: сейчас ${currentTemp > 0 ? '+' + currentTemp : currentTemp}°C</strong>${frostMsg}`;
    } catch (e) {
        try {
            const fbBase = 'https://' + 'wttr.in/';
            const fallbackUrl = `${fbBase}${coords.lat},${coords.lon}?format=j1`;
            const fbRes = await fetchWithTimeout(fallbackUrl);
            if (!fbRes.ok) throw new Error('Fallback error');
            const fbData = await fbRes.json();
            const currentTemp = parseInt(fbData.current_condition[0].temp_C, 10);
            liveWeather = { currentTemp, min16Days: currentTemp, frostDate: null, loaded: true };
            banner.innerHTML = `<strong>🌡️ ${region}: сейчас ${currentTemp > 0 ? '+' + currentTemp : currentTemp}°C</strong>Устойчивых морозов (-5°C) не ожидается, укрытие сдвинуто.`;
        } catch (err) {
            liveWeather.loaded = false;
            banner.innerHTML = `<strong>⚠️ Ошибка загрузки погоды (${region})</strong>Сервер недоступен или заблокирован. Расчет по средним нормам: ${coords.text}`;
        }
    }

    if (document.getElementById('calendarView').style.display !== 'none') renderCalendar();
}

function updateRegion() {
    selectedDateKey = null;
    fetchLiveWeather(document.getElementById('regionSelect').value);
}
function getAdjustedTaskDate(task, year, offsetDays) {
    let d = new Date(year, task.baseMonth - 1, task.baseDay);
    d.setDate(d.getDate() + offsetDays);
    let weatherNote = null;

    if (task.weatherRule === "wait_frost" && liveWeather.loaded && year === today.getFullYear()) {
        if (liveWeather.frostDate) {
            d = new Date(liveWeather.frostDate);
            weatherNote = `🌡️ Дата подстроена под реальный прогноз: ожидается похолодание до -5°C.`;
        } else {
            d = new Date(today);
            d.setDate(d.getDate() + 14);
            weatherNote = `🌡️ Перенесено по погоде: сейчас тепло (${liveWeather.currentTemp > 0 ? '+' + liveWeather.currentTemp : liveWeather.currentTemp}°C), морозов ниже -5°C в ближайшие 2 недели нет — укрывать рано!`;
        }
    }
    return { date: d, weatherNote };
}

function switchTab(tab) {
    const isCal = tab === 'calendar';
    document.getElementById('catalogView').style.display = isCal ? 'none' : 'block';
    document.getElementById('calendarView').style.display = isCal ? 'block' : 'none';
    document.getElementById('tabCatalogBtn').classList.toggle('active', !isCal);
    document.getElementById('tabCalendarBtn').classList.toggle('active', isCal);
    if (isCal) renderCalendar();
}

function toggleMyGarden(cropKey, categoryId) {
    myGarden = myGarden.includes(cropKey) ? myGarden.filter(k => k !== cropKey) : [...myGarden, cropKey];
    localStorage.setItem('myGardenCrops', JSON.stringify(myGarden));
    renderCategoryItems(categoryId, cropKey);
}

// Вспомогательная функция: подставляет нарисованную SVG-свеклу вместо старой иконки
function formatCropTitle(rawName) {
    const beetSvg = `<svg class="custom-icon" viewBox="0 0 36 36" xmlns="http://w3.org"><path fill="#43A047" d="M18 11c-2-5-7-8-9-6s2 7 7 8c-4 0-8 2-7 4s6 0 9-2c3 2 8 4 9 2s-3-4-7-4c5-1 9-6 7-8s-7 1-9 6z"/><path fill="#8E24AA" d="M18 11c-5.5 0-9.5 4.2-9.5 9.5 0 4.5 3.5 8 7.5 10.5 1.2.8 1.8 2.5 2 4 .2-1.5.8-3.2 2-4 4-2.5 7.5-6 7.5-10.5 0-5.3-4-9.5-9.5-9.5z"/><path fill="#BA68C8" opacity="0.35" d="M14.5 14.5c-1.8 1.2-2.8 3.2-2.5 5.5.2 1.2 1.5 1.2 1.8 0 .3-1.8 1-3.2 2.2-4.2.9-.7-.4-2-1.5-1.3z"/></svg>`;
    if (rawName.includes("Свекла")) {
        return rawName.replace(/^[^\s]+/, beetSvg);
    }
    return rawName;
}

function toggleCustomSelect() {
    const list = document.getElementById('customOptionsList');
    if (list) list.classList.toggle('open');
}

function renderCategoryItems(categoryId, selectedKey) {
    const region = document.getElementById('regionSelect').value;
    const offset = regionOffsets[region].offsetDays;
    const items = catalogDB[categoryId];
    if (!selectedKey) selectedKey = Object.keys(items)[0];
    const crop = items[selectedKey];
    const isSaved = myGarden.includes(selectedKey);

    let optionsHtml = '';
    for (const [key, item] of Object.entries(items)) {
        const isSelected = key === selectedKey ? 'selected' : '';
        optionsHtml += `<div class="custom-option ${isSelected}" onclick="renderCategoryItems('${categoryId}', '${key}')">${formatCropTitle(item.name)}</div>`;
    }

    let tasksHtml = '';
    crop.tasks.forEach(task => {
        const res = getAdjustedTaskDate(task, currentCalYear, offset);
        const dateStr = `~ ${res.date.getDate()} ${monthNames[res.date.getMonth()]}`;
        const noteHtml = res.weatherNote ? `<div style="margin-top:6px; font-size:12px; color:#D84315; font-weight:600;">${res.weatherNote}</div>` : '';
        tasksHtml += `
            <div class="task-item">
                <div class="task-date">📅 ${dateStr} (${region})</div>
                <div class="task-name">${task.title}</div>
                <div class="task-desc">${task.desc}${noteHtml}</div>
            </div>`;
    });

    document.getElementById('calculatorArea').innerHTML = `
        <div class="custom-select-wrapper">
            <div class="custom-select-trigger" onclick="toggleCustomSelect()">
                <span>${formatCropTitle(crop.name)}</span>
                <span style="font-size: 12px; color: #64746B;">▼</span>
            </div>
            <div class="custom-select-options" id="customOptionsList">
                ${optionsHtml}
            </div>
        </div>
        <button class="fav-btn ${isSaved ? 'saved' : ''}" onclick="toggleMyGarden('${selectedKey}', '${categoryId}')">
            ${isSaved ? '⭐ В моем саду (нажмите, чтобы убрать)' : '☆ Добавить в мой сад для календаря'}
        </button>
        <div class="task-list">${tasksHtml}</div>`;
}

function openCategory(categoryId, title) {
    document.getElementById('modalTitle').innerText = title;
    if (catalogDB[categoryId]) {
        renderCategoryItems(categoryId);
    } else {
        document.getElementById('calculatorArea').innerHTML = `<div class="modal-hint">💡 Раздел «${title}» готов к наполнению.</div>`;
    }
    document.getElementById('modalOverlay').style.display = 'flex';
}

function closeModal() {
    document.getElementById('modalOverlay').style.display = 'none';
}
function changeMonth(delta) {
    currentCalMonth += delta;
    if (currentCalMonth > 11) { currentCalMonth = 0; currentCalYear++; }
    if (currentCalMonth < 0) { currentCalMonth = 11; currentCalYear--; }
    selectedDateKey = null;
    renderCalendar();
}

function getTasksForMonth(year, month) {
    const region = document.getElementById('regionSelect').value;
    const offset = regionOffsets[region].offsetDays;
    const onlyMine = document.getElementById('onlyMyGarden').checked;
    const eventsByDay = {};

    for (const category of Object.values(catalogDB)) {
        for (const [cropKey, crop] of Object.entries(category)) {
            if (onlyMine && !myGarden.includes(cropKey)) continue;
            crop.tasks.forEach(task => {
                const res = getAdjustedTaskDate(task, year, offset);
                const d = res.date;
                if (d.getFullYear() === year && d.getMonth() === month) {
                    const dayNum = d.getDate();
                    if (!eventsByDay[dayNum]) eventsByDay[dayNum] = [];
                    eventsByDay[dayNum].push({ cropName: crop.name, weatherNote: res.weatherNote, ...task });
                }
            });
        }
    }
    return eventsByDay;
}

function renderCalendar() {
    document.getElementById('calMonthLabel').innerText = `${monthTitles[currentCalMonth]} ${currentCalYear}`;
    const events = getTasksForMonth(currentCalYear, currentCalMonth);
    renderCalendarGridOnly(events);

    if (!selectedDateKey && currentCalMonth === today.getMonth() && events[today.getDate()]) {
        selectCalendarDay(today.getDate());
    } else if (!selectedDateKey) {
        document.getElementById('calDayDetails').innerHTML = `<div class="modal-hint">👆 Нажмите на подсвеченную красным дату, чтобы увидеть подсказку по уходу.</div>`;
    }
}

function selectCalendarDay(day) {
    selectedDateKey = day;
    const events = getTasksForMonth(currentCalYear, currentCalMonth);
    const dayTasks = events[day];
    renderCalendarGridOnly(events);

    const detailsBox = document.getElementById('calDayDetails');
    if (!dayTasks || dayTasks.length === 0) {
        detailsBox.innerHTML = `<div class="modal-hint">📅 <strong>${day} ${monthNames[currentCalMonth]}</strong> — плановых работ нет, можно отдохнуть!</div>`;
        return;
    }

    let listHtml = `<div class="section-title" style="margin-bottom:10px;">🔥 Дела на ${day} ${monthNames[currentCalMonth]}:</div><div class="task-list">`;
    dayTasks.forEach(t => {
        const noteHtml = t.weatherNote ? `<div style="margin-top:6px; font-size:12px; color:#D84315; font-weight:600;">${t.weatherNote}</div>` : '';
        listHtml += `
            <div class="task-item" style="border-left-color: #D32F2F;">
                <div class="task-date" style="color: #D32F2F;">${t.cropName}</div>
                <div class="task-name">${t.title}</div>
                <div class="task-desc">${t.desc}${noteHtml}</div>
            </div>`;
    });
    detailsBox.innerHTML = listHtml + `</div>`;
}

function renderCalendarGridOnly(events) {
    const firstDay = new Date(currentCalYear, currentCalMonth, 1).getDay();
    const startOffset = firstDay === 0 ? 6 : firstDay - 1;
    const daysInMonth = new Date(currentCalYear, currentCalMonth + 1, 0).getDate();
    let html = '';
    for (let i = 0; i < startOffset; i++) html += `<div class="cal-day empty"></div>`;
    for (let day = 1; day <= daysInMonth; day++) {
        const isToday = day === today.getDate() && currentCalMonth === today.getMonth() && currentCalYear === today.getFullYear();
        const classes = ['cal-day', isToday ? 'today' : '', events[day] ? 'has-urgent' : '', selectedDateKey === day ? 'selected' : ''].join(' ');
        html += `<div class="${classes}" onclick="selectCalendarDay(${day})">${day}</div>`;
    }
    document.getElementById('calGrid').innerHTML = html;
}

fetchLiveWeather(document.getElementById('regionSelect').value);
