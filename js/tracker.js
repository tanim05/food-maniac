(function () {
    'use strict';

    var STORAGE_KEY = 'foodmaniac.dietlog.v1';
    var DAY_MS = 24 * 60 * 60 * 1000;
    var MOOD_LABELS = {
        'on-track': 'On track',
        'okay': 'Okay-ish',
        'slipped': 'Slipped a little'
    };

    var form = document.getElementById('meal-form');
    var dateInput = document.getElementById('meal-date');
    var typeInput = document.getElementById('meal-type');
    var descInput = document.getElementById('meal-desc');
    var caloriesInput = document.getElementById('meal-calories');
    var waterInput = document.getElementById('meal-water');
    var moodInput = document.getElementById('meal-mood');
    var notesInput = document.getElementById('meal-notes');
    var logList = document.getElementById('log-list');
    var emptyLog = document.getElementById('empty-log');
    var weekChart = document.getElementById('week-chart');
    var feedback = document.getElementById('diet-feedback');

    function loadEntries() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            var parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function saveEntries(entries) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    }

    function localDateKey(d) {
        var year = d.getFullYear();
        var month = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return year + '-' + month + '-' + day;
    }

    function todayKey() {
        return localDateKey(new Date());
    }

    function lastNDays(n) {
        var days = [];
        var now = new Date();
        for (var i = n - 1; i >= 0; i--) {
            days.push(localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
        }
        return days;
    }

    function formatDayHeader(dateKey) {
        var parts = dateKey.split('-').map(Number);
        var d = new Date(parts[0], parts[1] - 1, parts[2]);
        var label = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        if (dateKey === todayKey()) {
            label += ' (Today)';
        }
        return label;
    }

    function escapeHtml(text) {
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function summarizeDay(entries) {
        var calories = 0;
        var water = 0;
        entries.forEach(function (e) {
            calories += e.calories || 0;
            water += e.water || 0;
        });
        var bits = [entries.length + (entries.length === 1 ? ' meal' : ' meals')];
        if (calories > 0) {
            bits.push(calories + ' kcal');
        }
        if (water > 0) {
            bits.push(water + ' water');
        }
        return bits.join(' · ');
    }

    function groupByDate(entries) {
        var groups = {};
        entries.forEach(function (e) {
            if (!groups[e.date]) {
                groups[e.date] = [];
            }
            groups[e.date].push(e);
        });
        return groups;
    }

    function renderLog(entries) {
        logList.innerHTML = '';
        emptyLog.style.display = entries.length ? 'none' : 'block';

        var groups = groupByDate(entries);
        var dates = Object.keys(groups).sort().reverse();

        dates.forEach(function (dateKey) {
            var dayEntries = groups[dateKey];
            var dayDiv = document.createElement('div');
            dayDiv.className = 'log-day';

            var header = document.createElement('div');
            header.className = 'log-day-header';
            header.innerHTML = '<h3>' + escapeHtml(formatDayHeader(dateKey)) + '</h3>' +
                '<span>' + escapeHtml(summarizeDay(dayEntries)) + '</span>';
            dayDiv.appendChild(header);

            dayEntries.forEach(function (entry) {
                var row = document.createElement('div');
                row.className = 'log-entry';

                var meta = [MOOD_LABELS[entry.mood] || 'On track'];
                if (entry.calories) {
                    meta.push(entry.calories + ' kcal');
                }
                if (entry.water) {
                    meta.push(entry.water + (entry.water === 1 ? ' glass' : ' glasses') + ' of water');
                }

                var html = '<span class="badge">' + escapeHtml(entry.type) + '</span>' +
                    '<div class="entry-body">' +
                    '<p>' + escapeHtml(entry.desc) + '</p>' +
                    '<div class="entry-meta">' + escapeHtml(meta.join(' · ')) + '</div>';
                if (entry.notes) {
                    html += '<div class="entry-notes">' + escapeHtml(entry.notes) + '</div>';
                }
                html += '</div>' +
                    '<button class="delete-entry" type="button" title="Remove this entry" data-id="' + entry.id + '">&times;</button>';

                row.innerHTML = html;
                dayDiv.appendChild(row);
            });

            logList.appendChild(dayDiv);
        });
    }

    function computeStreak(entries) {
        var daysWithEntries = {};
        entries.forEach(function (e) {
            daysWithEntries[e.date] = true;
        });

        var now = new Date();
        var cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (!daysWithEntries[localDateKey(cursor)]) {
            cursor = new Date(cursor.getTime() - DAY_MS);
        }

        var streak = 0;
        while (daysWithEntries[localDateKey(cursor)]) {
            streak++;
            cursor = new Date(cursor.getTime() - DAY_MS);
        }
        return streak;
    }

    function renderStats(entries) {
        var today = todayKey();
        var todayEntries = entries.filter(function (e) { return e.date === today; });

        var caloriesToday = 0;
        var waterToday = 0;
        todayEntries.forEach(function (e) {
            caloriesToday += e.calories || 0;
            waterToday += e.water || 0;
        });

        var week = lastNDays(7);
        var weekEntries = entries.filter(function (e) { return week.indexOf(e.date) !== -1; });
        var onTrack = weekEntries.filter(function (e) { return e.mood === 'on-track'; }).length;
        var onTrackPct = weekEntries.length ? Math.round((onTrack / weekEntries.length) * 100) : 0;

        document.getElementById('stat-meals-today').textContent = todayEntries.length;
        document.getElementById('stat-water-today').textContent = waterToday;
        document.getElementById('stat-calories-today').textContent = caloriesToday;
        document.getElementById('stat-streak').textContent = computeStreak(entries);
        document.getElementById('stat-ontrack').textContent = onTrackPct + '%';
    }

    function renderWeekChart(entries) {
        var days = lastNDays(7);
        var groups = groupByDate(entries);
        var maxCount = 1;
        days.forEach(function (d) {
            var count = groups[d] ? groups[d].length : 0;
            if (count > maxCount) {
                maxCount = count;
            }
        });

        weekChart.innerHTML = '';
        days.forEach(function (dateKey) {
            var dayEntries = groups[dateKey] || [];
            var count = dayEntries.length;
            var parts = dateKey.split('-').map(Number);
            var label = new Date(parts[0], parts[1] - 1, parts[2])
                .toLocaleDateString(undefined, { weekday: 'short' });

            var dayCalories = 0;
            dayEntries.forEach(function (e) { dayCalories += e.calories || 0; });

            var col = document.createElement('div');
            col.className = 'week-day';

            var height = count ? Math.max(12, Math.round((count / maxCount) * 100)) : 0;
            var title = count
                ? count + (count === 1 ? ' meal' : ' meals') + (dayCalories ? ', ' + dayCalories + ' kcal' : '')
                : 'Nothing logged';

            col.innerHTML = '<div class="week-bar" style="height:' + height + '%" title="' + escapeHtml(title) + '">' +
                (count ? '<span>' + count + '</span>' : '') +
                '</div>' +
                '<div class="week-label">' + escapeHtml(label) + '</div>';
            weekChart.appendChild(col);
        });
    }

    function renderFeedback(entries) {
        if (!entries.length) {
            feedback.textContent = 'Log a few meals and I will sum up how your diet is going here.';
            return;
        }

        var week = lastNDays(7);
        var weekEntries = entries.filter(function (e) { return week.indexOf(e.date) !== -1; });
        var daysLogged = {};
        var waterTotal = 0;
        var onTrack = 0;
        weekEntries.forEach(function (e) {
            daysLogged[e.date] = true;
            waterTotal += e.water || 0;
            if (e.mood === 'on-track') {
                onTrack++;
            }
        });

        var loggedCount = Object.keys(daysLogged).length;
        var sentences = [];

        if (loggedCount >= 6) {
            sentences.push('Great consistency — you logged food on ' + loggedCount + ' of the last 7 days.');
        } else if (loggedCount >= 3) {
            sentences.push('You logged food on ' + loggedCount + ' of the last 7 days — try to record every day for a clearer picture.');
        } else {
            sentences.push('You only logged on ' + loggedCount + ' of the last 7 days — recording everything you eat is the first step.');
        }

        if (weekEntries.length) {
            var pct = Math.round((onTrack / weekEntries.length) * 100);
            if (pct >= 80) {
                sentences.push(pct + '% of your meals were on track this week — excellent, keep it up!');
            } else if (pct >= 50) {
                sentences.push(pct + '% of your meals were on track this week — a solid base to build on.');
            } else {
                sentences.push('Only ' + pct + '% of your meals were on track this week — plan tomorrow\'s meals tonight to make healthy choices easier.');
            }
        }

        if (waterTotal > 0) {
            var avgWater = waterTotal / Math.max(loggedCount, 1);
            if (avgWater >= 8) {
                sentences.push('Hydration is on point (about ' + Math.round(avgWater) + ' glasses on logged days).');
            } else {
                sentences.push('You average about ' + avgWater.toFixed(1) + ' glasses of water on logged days — aim for 8.');
            }
        } else {
            sentences.push('Tip: log your water glasses too, hydration is half the diet.');
        }

        feedback.textContent = sentences.join(' ');
    }

    function renderAll() {
        var entries = loadEntries();
        renderLog(entries);
        renderStats(entries);
        renderWeekChart(entries);
        renderFeedback(entries);
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();

        var desc = descInput.value.trim();
        if (!desc) {
            descInput.focus();
            return;
        }

        var entries = loadEntries();
        entries.push({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
            date: dateInput.value || todayKey(),
            type: typeInput.value,
            desc: desc,
            calories: Math.max(0, parseInt(caloriesInput.value, 10) || 0),
            water: Math.max(0, parseInt(waterInput.value, 10) || 0),
            mood: moodInput.value,
            notes: notesInput.value.trim()
        });
        saveEntries(entries);

        descInput.value = '';
        caloriesInput.value = '';
        waterInput.value = '0';
        notesInput.value = '';
        descInput.focus();

        renderAll();
    });

    logList.addEventListener('click', function (event) {
        var button = event.target.closest('.delete-entry');
        if (!button) {
            return;
        }
        var entries = loadEntries().filter(function (e) { return e.id !== button.getAttribute('data-id'); });
        saveEntries(entries);
        renderAll();
    });

    document.getElementById('clear-log').addEventListener('click', function () {
        if (!loadEntries().length) {
            return;
        }
        if (window.confirm('Delete your whole food log? This cannot be undone.')) {
            localStorage.removeItem(STORAGE_KEY);
            renderAll();
        }
    });

    document.getElementById('export-log').addEventListener('click', function () {
        var entries = loadEntries();
        if (!entries.length) {
            window.alert('Your log is empty — add some meals first.');
            return;
        }
        var blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'food-maniac-diet-log-' + todayKey() + '.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    });

    dateInput.value = todayKey();
    renderAll();
})();
