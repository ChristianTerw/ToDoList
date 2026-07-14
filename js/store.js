/*
 * store.js — the app's single source of truth.
 *
 * Everything reads and writes through this module, never through localStorage
 * directly. That indirection is deliberate: to move from local-first to
 * cloud sync later, only the load()/persist() internals need to change
 * (e.g. swap localStorage for a Supabase/Firebase call) — the rest of the
 * app keeps calling the same methods.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'todo.state.v1';
  var CATEGORIES = ['Research', 'Teaching', 'Admin', 'Wellness'];

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function emptyState() {
    return { tasks: [], meetings: [], version: 1 };
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return emptyState();
      parsed.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
      parsed.meetings = Array.isArray(parsed.meetings) ? parsed.meetings : [];
      return parsed;
    } catch (err) {
      console.error('Failed to load state, starting fresh:', err);
      return emptyState();
    }
  }

  var state = load();
  var listeners = [];

  function persist() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save state:', err);
    }
    listeners.forEach(function (fn) { fn(state); });
  }

  function nextOrder(category) {
    var inCat = state.tasks.filter(function (t) { return t.category === category; });
    return inCat.reduce(function (max, t) { return Math.max(max, t.order || 0); }, 0) + 1;
  }

  var Store = {
    CATEGORIES: CATEGORIES.slice(),

    subscribe: function (fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (l) { return l !== fn; });
      };
    },

    // ---- Tasks ----
    getTasks: function (category) {
      var list = state.tasks.slice();
      if (category) list = list.filter(function (t) { return t.category === category; });
      return list.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    },

    getTask: function (id) {
      return state.tasks.find(function (t) { return t.id === id; }) || null;
    },

    addTask: function (category, title) {
      var task = {
        id: uid(),
        category: CATEGORIES.indexOf(category) >= 0 ? category : CATEGORIES[0],
        title: (title || '').trim() || 'Untitled task',
        notes: '',
        subtasks: [],
        done: false,
        order: nextOrder(category),
        createdAt: new Date().toISOString()
      };
      state.tasks.push(task);
      persist();
      return task;
    },

    updateTask: function (id, patch) {
      var task = this.getTask(id);
      if (!task) return;
      Object.keys(patch).forEach(function (k) { task[k] = patch[k]; });
      persist();
    },

    toggleTask: function (id) {
      var task = this.getTask(id);
      if (!task) return;
      task.done = !task.done;
      persist();
    },

    deleteTask: function (id) {
      state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
      persist();
    },

    /* Persist a new top-to-bottom ordering for one category. */
    reorderCategory: function (category, orderedIds) {
      orderedIds.forEach(function (id, index) {
        var task = state.tasks.find(function (t) { return t.id === id; });
        if (task) task.order = index + 1;
      });
      persist();
    },

    // ---- Subtasks ----
    addSubtask: function (taskId, title) {
      var task = this.getTask(taskId);
      if (!task) return;
      task.subtasks.push({ id: uid(), title: (title || '').trim(), done: false });
      persist();
    },

    toggleSubtask: function (taskId, subId) {
      var task = this.getTask(taskId);
      if (!task) return;
      var sub = task.subtasks.find(function (s) { return s.id === subId; });
      if (sub) { sub.done = !sub.done; persist(); }
    },

    deleteSubtask: function (taskId, subId) {
      var task = this.getTask(taskId);
      if (!task) return;
      task.subtasks = task.subtasks.filter(function (s) { return s.id !== subId; });
      persist();
    },

    // ---- Meetings (recurring events) ----
    getMeetings: function () {
      return state.meetings.slice();
    },

    getMeeting: function (id) {
      return state.meetings.find(function (m) { return m.id === id; }) || null;
    },

    addMeeting: function (data) {
      var meeting = {
        id: uid(),
        title: (data.title || '').trim() || 'Untitled',
        recurrence: data.recurrence || 'weekly', // weekly | biweekly | monthly | none
        weekday: typeof data.weekday === 'number' ? data.weekday : 0,
        date: data.date || null,   // for one-time
        time: data.time || '',
        startDate: data.startDate || null,
        notes: data.notes || ''
      };
      state.meetings.push(meeting);
      persist();
      return meeting;
    },

    updateMeeting: function (id, patch) {
      var m = this.getMeeting(id);
      if (!m) return;
      Object.keys(patch).forEach(function (k) { m[k] = patch[k]; });
      persist();
    },

    deleteMeeting: function (id) {
      state.meetings = state.meetings.filter(function (m) { return m.id !== id; });
      persist();
    },

    // ---- Backup / restore ----
    exportJSON: function () {
      return JSON.stringify(state, null, 2);
    },

    importJSON: function (json) {
      var parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup file');
      state = {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        meetings: Array.isArray(parsed.meetings) ? parsed.meetings : [],
        version: 1
      };
      persist();
    }
  };

  global.Store = Store;
})(window);
