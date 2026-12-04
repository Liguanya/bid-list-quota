/* ============================================================
 * 登录门（前端本地校验，与机电清单系统同一套用法）
 * 账号 admin / 密码 123456
 * 说明：纯前端校验，仅用于访客隔离，不承载敏感数据
 * ============================================================ */
(function (global) {
  'use strict';

  var KEY = 'bid_auth_v1';
  var USERS = [
    { u: 'admin', p: '123456', name: '管理员' }
  ];

  function $(id) { return document.getElementById(id); }

  function readSession() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (o && o.u && o.t && (Date.now() - o.t) < 1000 * 60 * 60 * 24 * 30) return o;
    } catch (e) { /* ignore */ }
    return null;
  }

  function showMain(user) {
    $('loginPage').classList.add('hidden');
    $('mainPage').hidden = false;
    $('curUser').textContent = user.name || user.u;
  }

  function showLogin() {
    $('mainPage').hidden = true;
    $('loginPage').classList.remove('hidden');
    var el = $('loginUser');
    if (el) { try { el.focus(); } catch (e) {} }
  }

  function init() {
    var sess = readSession();
    if (sess) { showMain(sess); } else { showLogin(); }

    var form = $('loginForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var u = $('loginUser').value.trim();
        var p = $('loginPass').value;
        var err = $('loginErr');
        var hit = null;
        for (var i = 0; i < USERS.length; i++) {
          if (USERS[i].u === u && USERS[i].p === p) { hit = USERS[i]; break; }
        }
        if (hit) {
          var sess2 = { u: hit.u, name: hit.name, t: Date.now() };
          try { localStorage.setItem(KEY, JSON.stringify(sess2)); } catch (e2) {}
          err.textContent = '';
          err.classList.remove('show');
          $('loginPass').value = '';
          showMain(sess2);
        } else {
          err.textContent = '账号或密码错误，请重试';
          err.classList.add('show');
          $('loginPass').value = '';
          $('loginPass').focus();
        }
      });
    }

    var out = $('btnLogout');
    if (out) {
      out.addEventListener('click', function () {
        try { localStorage.removeItem(KEY); } catch (e) {}
        $('loginUser').value = '';
        $('loginPass').value = '';
        $('loginErr').textContent = '';
        $('loginErr').classList.remove('show');
        showLogin();
      });
    }
  }

  global.BID_AUTH = { USERS: USERS, KEY: KEY };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
