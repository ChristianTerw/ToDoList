/*
 * calendar.js — renders a month grid of recurring-meeting occurrences.
 */
(function (global) {
  'use strict';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  var CalendarView = {
    // The month currently displayed (first of the month).
    cursor: new Date(new Date().getFullYear(), new Date().getMonth(), 1),

    titleFor: function () {
      return MONTHS[this.cursor.getMonth()] + ' ' + this.cursor.getFullYear();
    },

    prev: function () {
      this.cursor = new Date(this.cursor.getFullYear(), this.cursor.getMonth() - 1, 1);
    },
    next: function () {
      this.cursor = new Date(this.cursor.getFullYear(), this.cursor.getMonth() + 1, 1);
    },
    today: function () {
      var now = new Date();
      this.cursor = new Date(now.getFullYear(), now.getMonth(), 1);
    },

    render: function (container, meetings, onDayClick) {
      container.innerHTML = '';
      var year = this.cursor.getFullYear();
      var month = this.cursor.getMonth();
      var first = new Date(year, month, 1);
      var startOffset = first.getDay();           // days of previous month to pad
      var daysInMonth = new Date(year, month + 1, 0).getDate();
      var todayStr = Recurrence.ymd(new Date());

      // Weekday header row.
      var head = el('div', 'cal-head');
      DOW.forEach(function (d) { head.appendChild(el('div', 'cal-dow', d)); });
      container.appendChild(head);

      var grid = el('div', 'cal-grid');
      // Leading blanks.
      for (var i = 0; i < startOffset; i++) {
        grid.appendChild(el('div', 'cal-cell cal-empty'));
      }
      for (var day = 1; day <= daysInMonth; day++) {
        var date = new Date(year, month, day);
        var cell = el('div', 'cal-cell');
        if (Recurrence.ymd(date) === todayStr) cell.classList.add('is-today');

        cell.appendChild(el('div', 'cal-daynum', String(day)));
        var events = Recurrence.meetingsOn(meetings, date);
        events.forEach(function (m) {
          var chip = el('div', 'cal-event', (m.time ? m.time + ' ' : '') + m.title);
          chip.title = m.title + (m.notes ? ' — ' + m.notes : '');
          cell.appendChild(chip);
        });

        if (onDayClick) {
          (function (d) {
            cell.addEventListener('click', function () { onDayClick(d); });
          })(new Date(date));
          cell.classList.add('clickable');
        }
        grid.appendChild(cell);
      }
      container.appendChild(grid);
    }
  };

  global.CalendarView = CalendarView;
})(window);
