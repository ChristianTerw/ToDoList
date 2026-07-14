/*
 * recurrence.js — turns a meeting's recurrence rule into concrete dates.
 *
 * Kept separate from storage and rendering so the rules can be tested and
 * extended (e.g. "every N weeks", monthly-by-weekday) without touching the UI.
 */
(function (global) {
  'use strict';

  var MS_PER_DAY = 24 * 60 * 60 * 1000;

  function ymd(date) {
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }

  function parseYmd(str) {
    if (!str) return null;
    var parts = str.split('-');
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function atMidnight(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  /*
   * Does `meeting` occur on `date`? `date` is any Date; only its Y/M/D matter.
   */
  function occursOn(meeting, date) {
    var day = atMidnight(date);
    var start = meeting.startDate ? parseYmd(meeting.startDate) : null;
    if (start && day < atMidnight(start)) return false;

    switch (meeting.recurrence) {
      case 'weekly':
        return day.getDay() === meeting.weekday;

      case 'biweekly': {
        if (day.getDay() !== meeting.weekday) return false;
        // Anchor to the start date (or the day itself if none): every other week.
        var anchor = start ? atMidnight(start) : day;
        // Move anchor forward to the first matching weekday on/after it.
        while (anchor.getDay() !== meeting.weekday) {
          anchor = new Date(anchor.getTime() + MS_PER_DAY);
        }
        var weeks = Math.round((day - anchor) / (MS_PER_DAY * 7));
        return weeks >= 0 && weeks % 2 === 0;
      }

      case 'monthly': {
        // Same day-of-month as the start date (or as `date` if none set).
        var ref = start || day;
        return day.getDate() === ref.getDate();
      }

      case 'none': {
        var one = parseYmd(meeting.date);
        return !!one && ymd(one) === ymd(day);
      }

      default:
        return false;
    }
  }

  /* All meetings occurring on a given date, sorted by time. */
  function meetingsOn(meetings, date) {
    return meetings
      .filter(function (m) { return occursOn(m, date); })
      .sort(function (a, b) { return (a.time || '99:99').localeCompare(b.time || '99:99'); });
  }

  var Recurrence = {
    occursOn: occursOn,
    meetingsOn: meetingsOn,
    ymd: ymd,
    parseYmd: parseYmd,
    describe: function (m) {
      var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      var when;
      switch (m.recurrence) {
        case 'weekly': when = 'Every ' + days[m.weekday]; break;
        case 'biweekly': when = 'Every other ' + days[m.weekday]; break;
        case 'monthly': {
          var ref = m.startDate ? parseYmd(m.startDate) : null;
          when = 'Monthly' + (ref ? ' on the ' + ref.getDate() : ''); break;
        }
        case 'none': when = m.date ? 'On ' + m.date : 'One-time'; break;
        default: when = '';
      }
      return when + (m.time ? ' at ' + m.time : '');
    }
  };

  global.Recurrence = Recurrence;
})(window);
