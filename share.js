/* Share JD — team board only. Sends the Work Sarthi JD with a ready message.
   PDF sharing needs the "jdFile" addition in Apps Script; without it the JD link is sent. */
(function () {
  "use strict";
  var cache = {};

  function val(v) { return (v || "").toString().trim(); }
  function jdLinkOf(j) { return val(j.jdViewLink || j.jdLink); }

  window.shareJdButton = function (j, idx) {
    return /^https?:\/\//i.test(jdLinkOf(j))
      ? '<button class="share-jd" type="button" data-share="' + idx + '">Share JD</button>' : "";
  };

  function message(j) {
    var lines = ["Hi,", "Sharing a job opening with you.", ""];
    if (val(j.jobTitle)) lines.push("Role: " + val(j.jobTitle));
    if (val(j.city || j.location)) lines.push("Location: " + val(j.city || j.location));
    if (val(j.salary)) lines.push("Salary: " + val(j.salary));
    lines.push("", "Please check the JD and reply if interested.", "- Team Work Sarthi");
    return lines.join("\n");
  }

  function fileId(url) {
    var m = url.match(/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/);
    return m ? m[1] : "";
  }

  // Resolves to a PDF File, or null if the server cannot supply one.
  function loadPdf(j) {
    var id = fileId(jdLinkOf(j));
    if (!id || !window.File || !navigator.canShare) return Promise.resolve(null);
    if (cache[id]) return Promise.resolve(cache[id]);
    var base = window.WS_CONFIG.SCRIPT_URL;
    return fetch(base + "?action=jdFile&id=" + encodeURIComponent(id) +
                 "&token=" + encodeURIComponent(window.wsTeamToken()), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.data) return null;
        var bin = atob(d.data), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        var name = ("JD - " + (val(j.jobTitle) || "Job")).replace(/[\\\/:*?"<>|]+/g, " ") + ".pdf";
        var file = new File([bytes], name, { type: "application/pdf" });
        if (!navigator.canShare({ files: [file] })) return null;
        cache[id] = file;
        return file;
      })
      .catch(function () { return null; });
  }

  function close() {
    var b = document.getElementById("shareOverlay");
    if (b) b.remove();
  }

  function open(j) {
    close();
    var box = document.createElement("div");
    box.className = "jd-overlay";
    box.id = "shareOverlay";
    box.innerHTML =
      '<div class="jd-window share-box" role="dialog" aria-modal="true" aria-label="Share JD">' +
        '<div class="jd-head"><span class="jd-title"></span>' +
          '<button class="jd-act" type="button" data-x>Close ✕</button></div>' +
        '<div class="share-body">' +
          '<textarea aria-label="Message"></textarea>' +
          '<button class="share-jd" type="button" data-pdf disabled>Preparing PDF...</button>' +
          '<input type="tel" aria-label="Candidate number" placeholder="Candidate number (optional, for link)">' +
          '<button class="jd-act" type="button" data-wa>Send on WhatsApp with JD link</button>' +
          '<p class="share-note" aria-live="polite"></p>' +
        "</div></div>";
    document.body.appendChild(box);

    var text = box.querySelector("textarea"), pdfBtn = box.querySelector("[data-pdf]"),
        note = box.querySelector(".share-note"), file = null;
    box.querySelector(".jd-title").textContent = "Share JD · " + val(j.jobTitle);
    text.value = message(j);

    loadPdf(j).then(function (f) {
      file = f;
      if (f) {
        pdfBtn.disabled = false;
        pdfBtn.textContent = "Send PDF + message";
      } else {
        pdfBtn.hidden = true;
        note.textContent = "PDF sending is not available here, so use the link button.";
      }
    });

    box.addEventListener("click", function (e) {
      if (e.target === box || e.target.closest("[data-x]")) { close(); return; }
      if (e.target.closest("[data-pdf]") && file) {
        // Some apps drop the caption, so keep the message on the clipboard too.
        if (navigator.clipboard) navigator.clipboard.writeText(text.value).catch(function () {});
        note.textContent = "Message also copied. Paste it if WhatsApp does not show it.";
        navigator.share({ files: [file], text: text.value }).catch(function (err) {
          if (err && err.name !== "AbortError") note.textContent = "Could not share the PDF. Use the link button.";
        });
      }
      if (e.target.closest("[data-wa]")) {
        var n = box.querySelector("input").value.replace(/\D/g, "").replace(/^0+/, "");
        if (n.length === 10) n = "91" + n;
        window.open("https://wa.me/" + n + "?text=" +
          encodeURIComponent(text.value + "\n\nJD: " + jdLinkOf(j)), "_blank", "noopener");
      }
    });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-share]");
    if (b) open(shownJobs[parseInt(b.getAttribute("data-share"), 10)]);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
})();
