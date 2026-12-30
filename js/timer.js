/* global TrelloPowerUp */

var t = TrelloPowerUp.iframe();

var state = { active: null, entries: [] };
var timerInterval = null;

var elements = {
  start: document.getElementById('start'),
  pause: document.getElementById('pause'),
  resume: document.getElementById('resume'),
  stop: document.getElementById('stop'),
  display: document.getElementById('timerDisplay'),
  status: document.getElementById('timerStatus'),
  entries: document.getElementById('entries')
};

var formatDuration = function(milliseconds) {
  var seconds = Math.max(0, Math.floor((milliseconds || 0) / 1000));
  var hours = Math.floor(seconds / 3600);
  var minutes = Math.floor((seconds % 3600) / 60);
  var remainingSeconds = seconds % 60;

  return [hours, minutes, remainingSeconds]
    .map(function(value) { return ('0' + value).slice(-2); })
    .join(':');
};

var getElapsed = function(active, now) {
  if (!active) {
    return 0;
  }

  var elapsed = active.accumulatedMs || 0;
  if (active.runningSince) {
    elapsed += Math.max(0, (now || Date.now()) - new Date(active.runningSince).getTime());
  }
  return elapsed;
};

var saveState = function() {
  return t.set('card', 'shared', 'timerState', state)
  .catch(function(error) {
    window.alert('Could not save the timer. The card data may be too large.');
    throw error;
  });
};

var toLocalInputValue = function(iso) {
  if (!iso) {
    return '';
  }
  var date = new Date(iso);
  var offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

var toIsoValue = function(localValue) {
  if (!localValue) {
    return null;
  }
  var date = new Date(localValue);
  return isNaN(date.getTime()) ? null : date.toISOString();
};

var escapeHtml = function(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

var renderEntries = function() {
  if (!state.entries.length) {
    elements.entries.innerHTML = '<div class="empty-state">No time entries yet.</div>';
    return;
  }

  var entriesHtml = state.entries.slice().reverse().map(function(entry) {
    return [
      '<div class="entry" data-entry-id="' + escapeHtml(entry.id) + '">',
      '  <label>Start',
      '    <input class="start-time" type="datetime-local" value="' + escapeHtml(toLocalInputValue(entry.startTime)) + '">',
      '  </label>',
      '  <label>End',
      '    <input class="end-time" type="datetime-local" value="' + escapeHtml(toLocalInputValue(entry.endTime)) + '">',
      '  </label>',
      '  <div class="entry-duration">' + escapeHtml(formatDuration(entry.durationMs)) + '</div>',
      '  <label class="notes">Notes',
      '    <input class="notes-text" type="text" value="' + escapeHtml(entry.notes) + '" placeholder="What did you work on?">',
      '  </label>',
      '  <div class="entry-actions">',
      '    <button class="save-entry" type="button">Save</button>',
      '    <button class="delete-entry mod-danger" type="button">Delete</button>',
      '  </div>',
      '</div>'
    ].join('');
  }).join('');

  elements.entries.innerHTML = entriesHtml;

  Array.prototype.forEach.call(elements.entries.querySelectorAll('.entry'), function(entryElement) {
    var entryId = entryElement.getAttribute('data-entry-id');

    entryElement.querySelector('.save-entry').addEventListener('click', function() {
      var startTime = toIsoValue(entryElement.querySelector('.start-time').value);
      var endTime = toIsoValue(entryElement.querySelector('.end-time').value);

      if (!startTime || !endTime) {
        window.alert('Enter a valid start and end time.');
        return;
      }

      var durationMs = new Date(endTime).getTime() - new Date(startTime).getTime();
      if (durationMs < 0) {
        window.alert('End time must be after start time.');
        return;
      }

      var entry = state.entries.find(function(item) { return item.id === entryId; });
      if (!entry) {
        return;
      }

      entry.startTime = startTime;
      entry.endTime = endTime;
      entry.durationMs = durationMs;
      entry.notes = entryElement.querySelector('.notes-text').value.trim();

      saveState()
      .then(renderEntries)
      .then(function() { t.sizeTo('#content'); });
    });

    entryElement.querySelector('.delete-entry').addEventListener('click', function() {
      state.entries = state.entries.filter(function(item) { return item.id !== entryId; });
      saveState()
      .then(renderEntries)
      .then(function() { t.sizeTo('#content'); });
    });
  });
};

var renderTimer = function() {
  var elapsed = getElapsed(state.active);

  if (!state.active) {
    elements.status.textContent = 'No timer running';
    elements.display.textContent = '00:00:00';
  } else if (state.active.runningSince) {
    elements.status.textContent = 'Timer running';
  } else {
    elements.status.textContent = 'Timer paused';
  }

  if (state.active) {
    elements.display.textContent = formatDuration(elapsed);
  }

  elements.start.style.display = state.active ? 'none' : '';
  elements.pause.style.display = state.active && state.active.runningSince ? '' : 'none';
  elements.resume.style.display = state.active && !state.active.runningSince ? '' : 'none';
  elements.stop.style.display = state.active ? '' : 'none';
};

t.render(function() {
  return t.get('card', 'shared', 'timerState')
  .then(function(savedState) {
    if (savedState) {
      state = savedState;
      state.entries = state.entries || [];
    }
  })
  .then(function() {
    renderTimer();
    renderEntries();
    t.sizeTo('#content');

    timerInterval = window.setInterval(renderTimer, 1000);
  });
});

window.addEventListener('unload', function() {
  if (timerInterval) {
    window.clearInterval(timerInterval);
  }
});

elements.start.addEventListener('click', function() {
  if (state.active) {
    return;
  }
  var now = new Date();
  state.active = {
    id: 'timer-' + now.getTime(),
    startTime: now.toISOString(),
    accumulatedMs: 0,
    runningSince: now.toISOString()
  };
  saveState().then(renderTimer);
});

elements.pause.addEventListener('click', function() {
  if (!state.active || !state.active.runningSince) {
    return;
  }
  state.active.accumulatedMs = getElapsed(state.active);
  state.active.runningSince = null;
  saveState().then(renderTimer);
});

elements.resume.addEventListener('click', function() {
  if (!state.active || state.active.runningSince) {
    return;
  }
  state.active.runningSince = new Date().toISOString();
  saveState().then(renderTimer);
});

elements.stop.addEventListener('click', function() {
  if (!state.active) {
    return;
  }

  var now = new Date();
  var durationMs = getElapsed(state.active, now.getTime());
  state.entries.push({
    id: state.active.id,
    startTime: state.active.startTime,
    endTime: now.toISOString(),
    durationMs: durationMs,
    notes: ''
  });
  state.active = null;

  saveState()
  .then(function() {
    renderTimer();
    renderEntries();
    t.sizeTo('#content');
  });
});
