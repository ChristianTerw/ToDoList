/*
 * app.js — wires the UI to the Store. Rendering + interactions live here.
 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var showCompleted = false;

  // ---------------------------------------------------------------------------
  // View switching
  // ---------------------------------------------------------------------------
  function switchView(name) {
    document.querySelectorAll('.view-tab').forEach(function (t) {
      t.classList.toggle('is-active', t.dataset.view === name);
    });
    $('#view-tasks').classList.toggle('is-active', name === 'tasks');
    $('#view-calendar').classList.toggle('is-active', name === 'calendar');
    if (name === 'calendar') renderCalendar();
  }

  document.querySelectorAll('.view-tab').forEach(function (tab) {
    tab.addEventListener('click', function () { switchView(tab.dataset.view); });
  });

  // ---------------------------------------------------------------------------
  // Tasks board
  // ---------------------------------------------------------------------------
  function renderBoard() {
    var board = $('#board');
    board.innerHTML = '';

    Store.CATEGORIES.forEach(function (category) {
      var col = document.createElement('section');
      col.className = 'column';
      col.dataset.category = category;

      var tasks = Store.getTasks(category);
      var visible = showCompleted ? tasks : tasks.filter(function (t) { return !t.done; });
      var openCount = tasks.filter(function (t) { return !t.done; }).length;

      var header = document.createElement('header');
      header.className = 'column-head';
      header.innerHTML =
        '<h2>' + category + '</h2>' +
        '<span class="count">' + openCount + '</span>';
      col.appendChild(header);

      var list = document.createElement('ul');
      list.className = 'task-list';
      list.dataset.category = category;

      visible.forEach(function (task) { list.appendChild(taskItem(task)); });
      col.appendChild(list);
      enableDragReorder(list, category);

      var adder = document.createElement('form');
      adder.className = 'add-task';
      adder.innerHTML =
        '<input type="text" placeholder="Add to ' + category + '…" aria-label="Add task to ' + category + '" />' +
        '<button type="submit" aria-label="Add">+</button>';
      adder.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = adder.querySelector('input');
        var title = input.value.trim();
        if (!title) return;
        Store.addTask(category, title);
        input.value = '';
        input.focus();
      });
      col.appendChild(adder);

      board.appendChild(col);
    });
  }

  function taskItem(task) {
    var li = document.createElement('li');
    li.className = 'task' + (task.done ? ' is-done' : '');
    li.dataset.id = task.id;

    var handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.textContent = '⋮⋮';

    var checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-check';
    checkbox.checked = task.done;
    checkbox.setAttribute('aria-label', 'Mark done');
    checkbox.addEventListener('change', function () { Store.toggleTask(task.id); });

    var body = document.createElement('button');
    body.type = 'button';
    body.className = 'task-body';
    var title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;
    body.appendChild(title);

    var meta = document.createElement('span');
    meta.className = 'task-meta';
    var bits = [];
    if (task.notes) bits.push('📝');
    if (task.subtasks && task.subtasks.length) {
      var done = task.subtasks.filter(function (s) { return s.done; }).length;
      bits.push('☑ ' + done + '/' + task.subtasks.length);
    }
    meta.textContent = bits.join('  ');
    if (bits.length) body.appendChild(meta);

    body.addEventListener('click', function () { openTaskDialog(task.id); });

    li.appendChild(handle);
    li.appendChild(checkbox);
    li.appendChild(body);
    return li;
  }

  // ---------------------------------------------------------------------------
  // Drag-to-reorder (pointer events → works with mouse and touch)
  // ---------------------------------------------------------------------------
  function enableDragReorder(list, category) {
    var dragging = null;

    function onMove(e) {
      if (!dragging) return;
      e.preventDefault();
      var siblings = Array.prototype.slice.call(list.querySelectorAll('.task:not(.dragging)'));
      var after = siblings.find(function (sib) {
        var box = sib.getBoundingClientRect();
        return e.clientY < box.top + box.height / 2;
      });
      if (after) {
        list.insertBefore(dragging, after);
      } else {
        list.appendChild(dragging);
      }
    }

    function endDrag() {
      if (!dragging) return;
      dragging.classList.remove('dragging');
      dragging = null;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', endDrag);
      document.removeEventListener('pointercancel', endDrag);
      var ids = Array.prototype.slice.call(list.querySelectorAll('.task'))
        .map(function (li) { return li.dataset.id; });
      Store.reorderCategory(category, ids);
    }

    list.addEventListener('pointerdown', function (e) {
      var handle = e.target.closest('.drag-handle');
      if (!handle) return;
      var li = handle.closest('.task');
      if (!li) return;

      e.preventDefault();
      dragging = li;
      li.classList.add('dragging');
      // Listen on the document so the drag survives the pointer leaving the
      // handle (and detaching/re-inserting the row during reordering).
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', endDrag);
      document.addEventListener('pointercancel', endDrag);
    });
  }

  // ---------------------------------------------------------------------------
  // Task detail dialog
  // ---------------------------------------------------------------------------
  var taskDialog = $('#task-dialog');
  var editingTaskId = null;

  function fillCategorySelect(select, selected) {
    select.innerHTML = '';
    Store.CATEGORIES.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      if (c === selected) opt.selected = true;
      select.appendChild(opt);
    });
  }

  function renderSubtasks(task) {
    var ul = $('#subtask-list');
    ul.innerHTML = '';
    (task.subtasks || []).forEach(function (sub) {
      var li = document.createElement('li');
      li.className = 'subtask' + (sub.done ? ' is-done' : '');

      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = sub.done;
      cb.addEventListener('change', function () {
        Store.toggleSubtask(task.id, sub.id);
        renderSubtasks(Store.getTask(task.id));
      });

      var span = document.createElement('span');
      span.className = 'subtask-title';
      span.textContent = sub.title;

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.textContent = '✕';
      del.addEventListener('click', function () {
        Store.deleteSubtask(task.id, sub.id);
        renderSubtasks(Store.getTask(task.id));
      });

      li.appendChild(cb);
      li.appendChild(span);
      li.appendChild(del);
      ul.appendChild(li);
    });
  }

  function openTaskDialog(id) {
    var task = Store.getTask(id);
    if (!task) return;
    editingTaskId = id;
    $('#task-title').value = task.title;
    $('#task-notes').value = task.notes || '';
    fillCategorySelect($('#task-category'), task.category);
    renderSubtasks(task);
    $('#subtask-input').value = '';
    taskDialog.showModal();
  }

  $('#subtask-input').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    var val = e.target.value.trim();
    if (!val || !editingTaskId) return;
    Store.addSubtask(editingTaskId, val);
    e.target.value = '';
    renderSubtasks(Store.getTask(editingTaskId));
  });

  $('#task-form').addEventListener('submit', function () {
    if (!editingTaskId) return;
    Store.updateTask(editingTaskId, {
      title: $('#task-title').value.trim() || 'Untitled task',
      notes: $('#task-notes').value,
      category: $('#task-category').value
    });
    editingTaskId = null;
  });

  $('#task-delete').addEventListener('click', function () {
    if (editingTaskId) Store.deleteTask(editingTaskId);
    editingTaskId = null;
    taskDialog.close();
  });

  // ---------------------------------------------------------------------------
  // Calendar + meetings
  // ---------------------------------------------------------------------------
  function renderCalendar() {
    $('#cal-title').textContent = CalendarView.titleFor();
    CalendarView.render($('#calendar'), Store.getMeetings(), function () {
      openMeetingDialog(); // clicking a day opens a fresh meeting form
    });
    renderMeetingList();
  }

  function renderMeetingList() {
    var ul = $('#meetings');
    ul.innerHTML = '';
    var meetings = Store.getMeetings();
    if (!meetings.length) {
      ul.innerHTML = '<li class="muted">No recurring meetings yet.</li>';
      return;
    }
    meetings.forEach(function (m) {
      var li = document.createElement('li');
      li.className = 'meeting';
      var info = document.createElement('button');
      info.type = 'button';
      info.className = 'meeting-info';
      info.innerHTML =
        '<strong>' + escapeHtml(m.title) + '</strong>' +
        '<span class="muted">' + escapeHtml(Recurrence.describe(m)) + '</span>';
      info.addEventListener('click', function () { openMeetingDialog(m.id); });
      li.appendChild(info);
      ul.appendChild(li);
    });
  }

  $('#cal-prev').addEventListener('click', function () { CalendarView.prev(); renderCalendar(); });
  $('#cal-next').addEventListener('click', function () { CalendarView.next(); renderCalendar(); });
  $('#cal-today').addEventListener('click', function () { CalendarView.today(); renderCalendar(); });
  $('#add-meeting-btn').addEventListener('click', function () { openMeetingDialog(); });

  var meetingDialog = $('#meeting-dialog');
  var editingMeetingId = null;

  function syncMeetingFields() {
    var rec = $('#meeting-recurrence').value;
    $('#weekday-field').hidden = (rec === 'none');
    $('#date-field').hidden = (rec !== 'none');
  }
  $('#meeting-recurrence').addEventListener('change', syncMeetingFields);

  function openMeetingDialog(id) {
    editingMeetingId = id || null;
    var del = $('#meeting-delete');
    if (id) {
      var m = Store.getMeeting(id);
      $('#meeting-dialog-title').textContent = 'Edit meeting';
      $('#meeting-title').value = m.title;
      $('#meeting-recurrence').value = m.recurrence;
      $('#meeting-weekday').value = String(m.weekday);
      $('#meeting-date').value = m.date || '';
      $('#meeting-time').value = m.time || '';
      $('#meeting-start').value = m.startDate || '';
      $('#meeting-notes').value = m.notes || '';
      del.hidden = false;
    } else {
      $('#meeting-dialog-title').textContent = 'Recurring meeting';
      $('#meeting-title').value = '';
      $('#meeting-recurrence').value = 'weekly';
      $('#meeting-weekday').value = '0';
      $('#meeting-date').value = '';
      $('#meeting-time').value = '';
      $('#meeting-start').value = '';
      $('#meeting-notes').value = '';
      del.hidden = true;
    }
    syncMeetingFields();
    meetingDialog.showModal();
  }

  $('#meeting-form').addEventListener('submit', function () {
    var data = {
      title: $('#meeting-title').value.trim() || 'Untitled',
      recurrence: $('#meeting-recurrence').value,
      weekday: Number($('#meeting-weekday').value),
      date: $('#meeting-date').value || null,
      time: $('#meeting-time').value || '',
      startDate: $('#meeting-start').value || null,
      notes: $('#meeting-notes').value
    };
    if (editingMeetingId) Store.updateMeeting(editingMeetingId, data);
    else Store.addMeeting(data);
    editingMeetingId = null;
  });

  $('#meeting-delete').addEventListener('click', function () {
    if (editingMeetingId) Store.deleteMeeting(editingMeetingId);
    editingMeetingId = null;
    meetingDialog.close();
  });

  // ---------------------------------------------------------------------------
  // Dialog close buttons
  // ---------------------------------------------------------------------------
  document.querySelectorAll('[data-close]').forEach(function (btn) {
    btn.addEventListener('click', function () { btn.closest('dialog').close(); });
  });

  // ---------------------------------------------------------------------------
  // Show/hide completed
  // ---------------------------------------------------------------------------
  $('#show-completed').addEventListener('change', function (e) {
    showCompleted = e.target.checked;
    renderBoard();
  });

  // ---------------------------------------------------------------------------
  // Backup / restore
  // ---------------------------------------------------------------------------
  var dataDialog = $('#data-dialog');
  $('#data-menu-btn').addEventListener('click', function () { dataDialog.showModal(); });

  $('#export-btn').addEventListener('click', function () {
    var blob = new Blob([Store.exportJSON()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'todo-backup-' + Recurrence.ymd(new Date()) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup downloaded');
  });

  $('#import-btn').addEventListener('click', function () { $('#import-file').click(); });
  $('#import-file').addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        Store.importJSON(reader.result);
        toast('Backup restored');
        dataDialog.close();
      } catch (err) {
        toast('Could not read that file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  Store.subscribe(function () {
    renderBoard();
    if ($('#view-calendar').classList.contains('is-active')) renderCalendar();
  });

  renderBoard();
})();
