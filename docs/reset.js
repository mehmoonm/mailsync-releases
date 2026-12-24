// Sets a new Quillmail password from the link in the reset email. The link's
// one-time sign-in arrives after "#", which browsers never send to a website.
(function () {
  var API = "https://sxcqlipetwugseroiifw.supabase.co/auth/v1";
  var KEY = "sb_publishable_74crF_xZOOBfhDgOaMT1xw_VDIcpXbf"; // public by design
  var $ = function (id) { return document.getElementById(id); };
  var say = function (t, ok) { $("msg").textContent = t; $("msg").className = ok ? "ok" : "bad"; };
  var link = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, "", location.pathname); // keep it out of the history
  var token = link.get("access_token");
  var factor = null;

  function call(method, path, body, auth) {
    return fetch(API + path, {
      method: method,
      headers: { apikey: KEY, Authorization: "Bearer " + (auth || token), "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      referrerPolicy: "no-referrer"
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = {};
        try { j = JSON.parse(t); } catch (e) {}
        if (!r.ok) throw new Error(j.msg || j.message || j.error_description || "Something went wrong. Please try again.");
        return j;
      });
    });
  }

  if (!token || link.get("type") !== "recovery") {
    $("intro").hidden = true;
    say("This link has expired or was already used. In Quillmail, choose \u201cForgot password?\u201d to get a new one.");
    return;
  }
  $("form").hidden = false;
  // Two-step sign-in: the new password needs the code as well.
  call("GET", "/user").then(function (u) {
    factor = (u.factors || []).filter(function (f) { return f.status === "verified" && f.factor_type === "totp"; })[0] || null;
    $("mfa").hidden = !factor;
  }).catch(function (e) { $("form").hidden = true; say(e.message); });

  $("form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var pass = $("p1").value;
    if (pass !== $("p2").value) return say("The two passwords don't match.");
    $("save").disabled = true;
    say("");
    var ready = Promise.resolve(token);
    if (factor) {
      ready = call("POST", "/factors/" + factor.id + "/challenge").then(function (c) {
        return call("POST", "/factors/" + factor.id + "/verify", { challenge_id: c.id, code: $("code").value.trim() });
      }).then(function (s) { return s.access_token; });
    }
    ready.then(function (auth) {
      token = auth;
      factor = null;
      return call("PUT", "/user", { password: pass }, auth);
    }).then(function () {
      $("form").hidden = true;
      $("intro").hidden = true;
      say("Your password is changed. Open Quillmail and sign in with the new one.", true);
      return call("POST", "/logout?scope=local").catch(function () {});
    }).catch(function (e) {
      $("save").disabled = false;
      say(e.message);
    });
  });
})();
