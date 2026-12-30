/* global TrelloPowerUp */

var GRAY_ICON = './images/icon-gray.svg';

var getTimerState = function(t) {
  return t.get('card', 'shared', 'timerState')
  .catch(function() {
    return null;
  })
  .then(function(state) {
    return state || { active: null, entries: [] };
  });
};

var getActiveElapsed = function(active) {
  if (!active) {
    return 0;
  }

  var elapsed = active.accumulatedMs || 0;
  if (active.runningSince) {
    elapsed += Math.max(0, Date.now() - new Date(active.runningSince).getTime());
  }
  return elapsed;
};

var formatTimerDuration = function(milliseconds) {
  var seconds = Math.max(0, Math.floor((milliseconds || 0) / 1000));
  var hours = Math.floor(seconds / 3600);
  var minutes = Math.floor((seconds % 3600) / 60);
  var remainingSeconds = seconds % 60;

  return [hours, minutes, remainingSeconds]
    .map(function(value) { return ('0' + value).slice(-2); })
    .join(':');
};

var openTimerPopup = function(t) {
  return t.popup({
    title: 'Card Timer',
    url: './timer.html',
    height: 560
  });
};

TrelloPowerUp.initialize({
  'card-badges': function(t) {
    return getTimerState(t).then(function(state) {
      var elapsed = getActiveElapsed(state.active);
      var totalDuration = (state.entries || []).reduce(function(sum, entry) {
        return sum + (entry.durationMs || 0);
      }, elapsed);

      return [{
        title: state.active
          ? (state.active.runningSince ? 'Timer running' : 'Timer paused')
          : 'Time tracked',
        text: formatTimerDuration(totalDuration),
        icon: GRAY_ICON,
        color: state.active && state.active.runningSince ? 'green' : null
      }];
    });
  },
  'card-buttons': function() {
    return [{
      icon: GRAY_ICON,
      text: 'Timer',
      callback: openTimerPopup
    }];
  }
});
