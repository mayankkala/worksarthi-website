/* Work Sarthi — team login for the team job board.
   The password is checked by the Google Apps Script (server side). The job data is only
   sent by the script when a valid login token is supplied. */
(function () {
  "use strict";
  var KEY = "ws_team_token";
  var loginBox = document.getElementById("teamLogin");
  var board = document.getElementById("teamBoard");
  var form = document.getElementById("teamLoginForm");
  var msg = document.getElementById("teamLoginMsg");
  var btn = document.getElementById("teamLoginBtn");
  var out = document.getElementById("teamLogout");

  function getToken() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function setToken(t) { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch (e) {} }

  function say(text, ok) {
    msg.hidden = !text;
    msg.textContent = text || "";
    msg.className = "ws-status " + (ok ? "ok" : "err");
  }

  function showBoard() {
    loginBox.hidden = true;
    board.hidden = false;
    out.hidden = false;
    window.fetchJobs();
  }

  function showLogin(text) {
    setToken("");
    board.hidden = true;
    out.hidden = true;
    loginBox.hidden = false;
    say(text || "", false);
  }

  // called by jobboard.js when the script says the token is missing or expired
  window.wsTeamLogout = function (text) { showLogin(text); };
  window.wsTeamToken = getToken;

  out.addEventListener("click", function () { showLogin(""); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var user = form.elements["user"].value.trim();
    var pass = form.elements["pass"].value;
    if (!user || !pass) { say("Please enter your login ID and password.", false); return; }
    btn.disabled = true; btn.textContent = "Checking...";
    say("", false);
    var url = (window.WS_CONFIG || {}).SCRIPT_URL;
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "teamLogin", record: { user: user, pass: pass } })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.success && d.token) {
          setToken(d.token);
          form.reset();
          showBoard();
        } else {
          say((d && d.error) || "Login failed. Please try again.", false);
        }
      })
      .catch(function () { say("Could not reach the server. Please check your internet and try again.", false); })
      .then(function () { btn.disabled = false; btn.textContent = "Log in"; });
  });

  if (getToken()) showBoard(); else showLogin("");
})();
