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
    window.alert('Could not save the timer. Check your card permissions and try again.');
    console.error('Unable to save timer state', error);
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

var formatEntryTime = function(iso) {
  if (!iso) {
    return '';
  }
  var date = new Date(iso);
  if (isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

var renderEntries = function() {
  if (!state.entries.length) {
    elements.entries.innerHTML = '<div class="empty-state">No history yet.</div>';
    return;
  }

  var entriesHtml = state.entries.slice().reverse().map(function(entry) {
    var notes = (entry.notes || '').trim();
    var startTime = formatEntryTime(entry.startTime);
    var endTime = formatEntryTime(entry.endTime);

    return [
      '<div class="entry" data-entry-id="' + escapeHtml(entry.id) + '">',
      '  <div class="entry-summary">',
      '    <div class="entry-summary-main">',
      '      <div class="entry-duration">' + escapeHtml(formatDuration(entry.durationMs)) + '</div>',
      '      <div class="entry-notes">' + escapeHtml(notes || 'No notes') + '</div>',
      '    </div>',
      '    <div class="entry-summary-side">',
      '      <div class="entry-time">' + escapeHtml(startTime) + ' - ' + escapeHtml(endTime) + '</div>',
      '      <button class="edit-entry icon-button" type="button" aria-expanded="false" title="Edit" aria-label="Edit">',
      '        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5V20h3.5L17.9 9.6l-3.5-3.5L4 16.5zm16.7-9.2c.4-.4.4-1 0-1.4l-2.1-2.1a1 1 0 0 0-1.4 0l-1.7 1.7 3.5 3.5 1.7-1.7z"/></svg>',
      '      </button>',
      '    </div>',
      '  </div>',
      '  <div class="entry-editor" hidden>',
      '    <div class="entry-fields">',
      '      <label>Start',
      '        <input class="start-time" type="datetime-local" value="' + escapeHtml(toLocalInputValue(entry.startTime)) + '">',
      '      </label>',
      '      <label>End',
      '        <input class="end-time" type="datetime-local" value="' + escapeHtml(toLocalInputValue(entry.endTime)) + '">',
      '      </label>',
      '      <label class="notes">Notes',
      '        <input class="notes-text" type="text" value="' + escapeHtml(notes) + '" placeholder="What did you work on?">',
      '      </label>',
      '    </div>',
      '    <div class="entry-actions">',
      '      <button class="delete-entry icon-button mod-danger" type="button" title="Delete" aria-label="Delete">',
      '        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h8l1 2h4v2H3V4h4l1-2zm-2 6h12l-1 12H7L6 8zm3 2v8h2v-8H9zm4 0v8h2v-8h-2z"/></svg>',
      '      </button>',
      '      <button class="save-entry icon-button mod-primary" type="button" title="Save" aria-label="Save">',
      '        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10v4z"/></svg>',
      '      </button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  }).join('');

  elements.entries.innerHTML = entriesHtml;

  Array.prototype.forEach.call(elements.entries.querySelectorAll('.entry'), function(entryElement) {
    var entryId = entryElement.getAttribute('data-entry-id');
    var editButton = entryElement.querySelector('.edit-entry');
    var editor = entryElement.querySelector('.entry-editor');

    editButton.addEventListener('click', function() {
      var isExpanded = editButton.getAttribute('aria-expanded') === 'true';
      editButton.setAttribute('aria-expanded', isExpanded ? 'false' : 'true');
      editor.hidden = isExpanded;
      editButton.title = isExpanded ? 'Edit' : 'Close';
      editButton.setAttribute('aria-label', isExpanded ? 'Edit' : 'Close');
      editButton.innerHTML = isExpanded
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5V20h3.5L17.9 9.6l-3.5-3.5L4 16.5zm16.7-9.2c.4-.4.4-1 0-1.4l-2.1-2.1a1 1 0 0 0-1.4 0l-1.7 1.7 3.5 3.5 1.7-1.7z"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"/></svg>';
      t.sizeTo('#content');
    });

    entryElement.querySelector('.save-entry').addEventListener('click', function(event) {
      var saveButton = event.currentTarget;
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

      saveButton.disabled = true;

      saveState()
      .then(function() {
        renderEntries();
        t.sizeTo('#content');
      })
      .catch(function() {
        saveButton.disabled = false;
      });
    });

    entryElement.querySelector('.delete-entry').addEventListener('click', function() {
      if (!window.confirm('Delete this activity entry?')) {
        return;
      }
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
