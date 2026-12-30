/* global TrelloPowerUp */

var t = TrelloPowerUp.iframe();

var roundCardDuration = function(milliseconds) {
  if (!milliseconds || milliseconds <= 0) {
    return 0;
  }
  var intervalMs = 15 * 60 * 1000;
  return Math.max(intervalMs, Math.floor(milliseconds / intervalMs) * intervalMs);
};

var formatHours = function(milliseconds) {
  var hours = (milliseconds || 0) / (60 * 60 * 1000);
  var unit = Math.abs(hours - 1) < 0.05 ? 'hour' : 'hours';
  return hours.toFixed(2) + ' ' + unit;
};

var formatDate = function(iso) {
  if (!iso) {
    return 'No history';
  }
  var date = new Date(iso);
  return isNaN(date.getTime())
    ? 'Invalid date'
    : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

var escapeHtml = function(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

var getLabelNames = function(card) {
  if (!card.labels || !card.labels.length) {
    return [];
  }
  return card.labels.map(function(label) {
    return label.name || label.color || '';
  }).filter(Boolean);
};

var getCardReport = function(card) {
  return t.get(card.id, 'shared', 'timerState')
  .catch(function() {
    return null;
  })
  .then(function(state) {
    var entries = state && state.entries ? state.entries : [];
    var startTimes = entries
      .map(function(entry) { return entry.startTime ? new Date(entry.startTime).getTime() : NaN; })
      .filter(function(value) { return !isNaN(value); });
    var endTimes = entries
      .map(function(entry) { return entry.endTime ? new Date(entry.endTime).getTime() : NaN; })
      .filter(function(value) { return !isNaN(value); });
    var earliest = startTimes.length ? new Date(Math.min.apply(Math, startTimes)).toISOString() : null;
    var latest = endTimes.length ? new Date(Math.max.apply(Math, endTimes)).toISOString() : null;
    var duration = entries.reduce(function(total, entry) {
      return total + (entry.durationMs || 0);
    }, 0);

    return {
      card: card,
      earliest: earliest,
      latest: latest,
      duration: roundCardDuration(duration)
    };
  });
};

var renderReport = function(lists, cardReports) {
  var content = document.getElementById('reportContent');
  var reportSummary = document.getElementById('reportSummary');
  var boardDuration = cardReports.reduce(function(total, report) {
    return total + report.duration;
  }, 0);

  reportSummary.textContent = cardReports.length + ' tasks - ' + formatHours(boardDuration) + ' total';

  if (!lists.length) {
    content.innerHTML = '<div class="report-empty">No lists found on this board.</div>';
    return;
  }

  var html = lists.map(function(list) {
    var reports = cardReports.filter(function(report) {
      return report.card.idList === list.id;
    });
    var listDuration = reports.reduce(function(total, report) {
      return total + report.duration;
    }, 0);
    var listStartTimes = reports
      .map(function(report) { return report.earliest; })
      .filter(Boolean);
    var listEndTimes = reports
      .map(function(report) { return report.latest; })
      .filter(Boolean);
    var listEarliest = listStartTimes.length
      ? new Date(Math.min.apply(Math, listStartTimes.map(function(value) { return new Date(value).getTime(); }))).toISOString()
      : null;
    var listLatest = listEndTimes.length
      ? new Date(Math.max.apply(Math, listEndTimes.map(function(value) { return new Date(value).getTime(); }))).toISOString()
      : null;
    var listRange = listEarliest || listLatest
      ? formatDate(listEarliest) + ' - ' + formatDate(listLatest)
      : '';
    var cardsHtml = reports.map(function(report) {
      var card = report.card;
      var labelNames = getLabelNames(card);
      var labelsHtml = labelNames.length
        ? '<div class="report-card-labels">' + escapeHtml(labelNames.join(' | ')) + '</div>'
        : '';
      var descriptionHtml = card.desc && card.desc.trim()
        ? '<div class="report-card-description">' + escapeHtml(card.desc) + '</div>'
        : '';
      var completed = 'Completed on ' + formatDate(report.latest);

      return [
        '<article class="report-card">',
        '  <div>',
        '    <div class="report-card-title">' + escapeHtml(card.name) + '</div>',
        descriptionHtml,
        labelsHtml,
        '  </div>',
        '  <div class="report-card-completed">' + escapeHtml(completed) + '</div>',
        '  <div class="report-card-duration">' + escapeHtml(formatHours(report.duration)) + '</div>',
        '</article>'
      ].join('');
    }).join('');

    if (!cardsHtml) {
      cardsHtml = '<div class="report-empty">No cards in this list.</div>';
    }

    return [
      '<section class="report-list">',
      '  <header class="report-list-header">',
      '    <div>',
      '      <div class="report-list-name">' + escapeHtml(list.name) + '</div>',
      '      ' + (listRange ? '<div class="report-list-range">' + escapeHtml(listRange) + '</div>' : ''),
      '    </div>',
      '    <div></div>',
      '    <div class="report-list-total">' + escapeHtml(formatHours(listDuration)) + '</div>',
      '  </header>',
      cardsHtml,
      '</section>'
    ].join('');
  }).join('');

  content.innerHTML = html;
};

t.render(function() {
  document.getElementById('printReport').addEventListener('click', function() {
    window.print();
  });
  document.getElementById('reportGenerated').textContent =
    'Timesheet Created on ' + new Date().toLocaleString();

  return Promise.all([
    t.lists('all'),
    t.cards('all'),
    t.board('name')
  ])
  .then(function(results) {
    var lists = results[0] || [];
    var cards = results[1] || [];
    var board = results[2];
    var boardName = typeof board === 'string'
      ? board
      : (board && (board.name || board.value)) || 'Board';
    document.getElementById('reportTitle').textContent = 'Timesheet - ' + boardName;
    var context = t.getContext();
    var listId = context && context.list;
    if (listId) {
      lists = lists.filter(function(list) { return list.id === listId; });
    }
    return Promise.all(cards.map(getCardReport))
    .then(function(cardReports) {
      renderReport(lists, cardReports);
    });
  })
  .catch(function(error) {
    document.getElementById('reportContent').innerHTML =
      '<div class="report-error">Could not load the board report.</div>';
    document.getElementById('reportSummary').textContent = 'Board data unavailable';
    console.error('Unable to build time report', error);
  });
});
