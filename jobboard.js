/* Work Sarthi job board — original script. The web-app URL now lives in assets/js/config.js */
var SCRIPT_URL = (window.WS_CONFIG && window.WS_CONFIG.SCRIPT_URL) || "";
function teamToken(){ return (window.wsTeamToken && window.wsTeamToken()) || ""; }

var allJobs = [];
var shownJobs = [];
var expMode = "all";

// Only jobs whose Vacancy Status (column Y) matches one of these are shown.
var ALLOWED_STATUSES = ["Open","Low Priority","Hold"];

function esc(t){
  return (t||"").toString()
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}

// "—", "-", "N/A" and blanks all count as no value.
function has(t){
  var s=(t||"").toString().trim();
  return !!s && s!=="—" && s!=="–" && s!=="-" && s.toLowerCase()!=="n/a";
}

function txt(t){ return (t||"").toString().trim(); }

// ── Content formatters ───────────────────────────────
function isBulletLine(l){ return /^[•▪●\-–—*]\s*/.test(l); }
function stripBullet(l){ return l.replace(/^[•▪●\-–—*]+\s*/,"").trim(); }

function formatBlock(raw){
  var lines=txt(raw).split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  if(!lines.length) return "";

  var bulletCount=lines.filter(isBulletLine).length;
  if(bulletCount>=Math.max(1,Math.ceil(lines.length/2))){
    return '<ul class="section-list">'+
      lines.map(function(l){return "<li>"+esc(stripBullet(l))+"</li>";}).join("")+
      "</ul>";
  }

  var labelCount=lines.filter(function(l){return /^[A-Za-z][A-Za-z /&]{1,25}:\s*/.test(l);}).length;
  if(labelCount>=Math.max(1,Math.ceil(lines.length/2))){
    return lines.map(function(l){
      var m=l.match(/^([A-Za-z][A-Za-z /&]{1,25}):\s*(.*)$/);
      if(!m) return '<div class="label-line">'+esc(l)+"</div>";
      return '<div class="label-line"><b>'+esc(m[1])+":</b> "+esc(m[2])+"</div>";
    }).join("");
  }

  return '<div class="section-text">'+esc(lines.join("\n"))+"</div>";
}

function section(title,raw){
  if(!has(raw)) return "";
  return '<div class="section"><div class="section-title">'+esc(title)+"</div>"+formatBlock(raw)+"</div>";
}

function line(key,val){
  if(!has(val)) return "";
  return '<p class="info-line"><b>'+esc(key)+':</b> '+esc(txt(val))+"</p>";
}

function lineLink(key,url,label){
  if(!has(url)) return "";
  return '<p class="info-line"><b>'+esc(key)+':</b> <a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+"</a></p>";
}

// ── Tags ─────────────────────────────────────────────
function simpleTag(val,cls,prefix){
  if(!has(val)) return "";
  return '<span class="tag '+cls+'">'+(prefix?esc(prefix):"")+esc(txt(val))+"</span>";
}

/* "female" literally contains "male", so a plain substring test for "male"
   is true for female-only jobs. Strip every "female" out first, then look
   for a leftover "male". */
function genderFlags(g){
  var gl=txt(g).toLowerCase();
  var female=gl.indexOf("female")!==-1;
  var male=gl.replace(/female/g,"").indexOf("male")!==-1;
  var both=gl.indexOf("both")!==-1||(male&&female);
  return {female:female,male:male,both:both};
}

function genderTag(g){
  var gl=txt(g).toLowerCase();
  if(!has(g)||gl==="any") return '<span class="tag tag-any">Any Gender</span>';

  var f=genderFlags(g);
  if(f.both) return '<span class="tag tag-both">Male / Female</span>';
  if(f.male) return '<span class="tag tag-male">Male</span>';
  if(f.female) return '<span class="tag tag-female">Female</span>';
  return '<span class="tag tag-any">'+esc(txt(g))+"</span>";
}

function vacancyTag(n){
  if(!has(n)) return "";
  var s=txt(n);
  if(s==="0") return "";
  var num=parseInt(s,10);
  var label=isNaN(num)?s+" Vacancies":(num===1?"1 Vacancy":num+" Vacancies");
  return '<span class="tag tag-vacancy">'+esc(label)+"</span>";
}

// "Team: 23", "Age: 34", "Bond: No" — hidden when the cell is blank.
// If the cell already starts with the label (e.g. "Age 25-30"), the label isn't repeated.
function labelTag(label,val,cls){
  if(!has(val)) return "";
  var s=txt(val).replace(new RegExp("^"+label+"\\s*[:\\-]?\\s*","i"),"");
  if(!s) return "";
  return '<span class="tag '+cls+'">'+esc(label)+": "+esc(s)+"</span>";
}

function teamTag(n){ return labelTag("Team",n,"tag-team"); }
function ageTag(a){  return labelTag("Age",a,"tag-age"); }
function bondTag(b){ return labelTag("Bond",b,"tag-bond"); }

// JD Type — shown as a plain tag, hidden when the cell is blank
function jdTypeTag(v){ return simpleTag(v,"tag-jd"); }

// Only Local Candidates (column AE) — Yes / No, hidden when blank
function isYes(v){ var s=txt(v).toLowerCase(); return s==="yes"||s==="y"||s==="true"; }
function isNo(v){  var s=txt(v).toLowerCase(); return s==="no"||s==="n"||s==="false"; }

function localTag(v){
  if(!has(v)) return "";
  if(isYes(v)) return '<span class="tag tag-local">&#128205; Only Local Candidates</span>';
  if(isNo(v))  return '<span class="tag tag-nonlocal">Outside Candidates OK</span>';
  return '<span class="tag tag-any">Local: '+esc(txt(v))+"</span>";
}

function benefitsTag(v){
  if(!has(v)) return "";
  return '<span class="tag tag-benefits">Benefits: '+esc(txt(v))+"</span>";
}

// ── Top-right badges ─────────────────────────────────
function statusBadge(s){
  if(!has(s)) return "";
  var sl=txt(s).toLowerCase();
  var cls="pb-default";
  if(sl.indexOf("hold")!==-1) cls="pb-hold";
  else if(sl.indexOf("low")!==-1) cls="pb-top";
  else if(sl.indexOf("open")!==-1) cls="pb-open";
  return '<span class="priority-badge '+cls+'"><span class="pb-dot"></span>'+esc(txt(s))+"</span>";
}

function prefBadge(p){
  if(!has(p)) return "";
  var r=p.toLowerCase().indexOf("restrict")!==-1;
  return '<span class="mini-badge '+(r?"mb-restricted":"mb-open")+'" title="'+esc(txt(p))+'">'+esc(txt(p))+"</span>";
}

function tlBadge(tl){
  if(!has(tl)) return "";
  return '<span class="mini-badge mb-tl" title="Team Leader: '+esc(txt(tl))+'">TL: '+esc(txt(tl))+"</span>";
}

// Is this job's status one we're allowed to display?
function statusAllowed(s){
  var sl=txt(s).toLowerCase();
  return ALLOWED_STATUSES.map(function(x){return x.toLowerCase();}).indexOf(sl)!==-1;
}

// ── Dates ────────────────────────────────────────────
var MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmtDate(d){
  var raw=txt(d);
  if(!has(raw)) return "";
  var machine=/^\d{4}-\d{2}-\d{2}/.test(raw)||raw.indexOf("GMT")!==-1;
  if(!machine) return raw;
  var dt=new Date(raw);
  if(isNaN(dt.getTime())) return raw;
  return dt.getDate()+" "+MONTHS[dt.getMonth()]+" "+dt.getFullYear();
}

function dateValue(d){
  var dt=new Date(txt(d));
  return isNaN(dt.getTime())?0:dt.getTime();
}

// ── Field normaliser ─────────────────────────────────
function normKey(k){ return String(k||"").toLowerCase().replace(/[^a-z0-9]/g,""); }

function pick(bag,names){
  for(var i=0;i<names.length;i++){
    var k=normKey(names[i]);
    if(bag.hasOwnProperty(k)&&has(bag[k])) return txt(bag[k]);
  }
  return "";
}

// Fields that the search box looks into. Logs, SPOC details, links and dates
// are deliberately left out so they don't cause false matches.
var SEARCH_FIELDS=[
  "jobTitle","company","industry","category","city","location","address",
  "experience","salary","gender","timing","applicantType","preferences",
  "jdType","aboutCompany","aboutRole","responsibilities","coreRequirements",
  "specificRequirements","screening","remarks"
];

function buildSearchText(j){
  return SEARCH_FIELDS.map(function(f){ return txt(j[f]); })
    .join(" ")
    .toLowerCase();
}

function normalizeJob(raw){
  var bag={};
  Object.keys(raw).forEach(function(k){ bag[normKey(k)]=raw[k]; });

  var job={
    jobTitle:             pick(bag,["jobTitle","Job Title","subcategory","sub-category","role","designation"]),
    company:              pick(bag,["company","Company","Company Name","firm"]),
    industry:             pick(bag,["industry","Industry","lob"]),
    date:                 pick(bag,["date","Onboarding Date","onboardingDate"]),
    category:             pick(bag,["category","Category","Required Category"]),
    location:             pick(bag,["location","Work Location","workLocation"]),
    experience:           pick(bag,["experience","Experience"]),
    salary:               pick(bag,["salary","Salary Range","salaryRange"]),
    gender:               pick(bag,["gender","Gender","Gender Required"]),
    timing:               pick(bag,["timing","Working Shift","workingShift","shift"]),
    vacancies:            pick(bag,["vacancies","No. of Vacancy","noOfVacancy","vacancy"]),
    applicantType:        pick(bag,["applicantType","Applicant Type"]),
    preferences:          pick(bag,["preferences","Preferences","preference"]),
    aboutCompany:         pick(bag,["aboutCompany","About Company"]),
    aboutRole:            pick(bag,["aboutRole","About Role","description"]),
    responsibilities:     pick(bag,["responsibilities","Key Responsibilities","keyResponsibilities"]),
    coreRequirements:     pick(bag,["coreRequirements","Core Requirements","requirements"]),
    specificRequirements: pick(bag,["specificRequirements","Specific Requirements","Additional Requirements"]),
    screening:            pick(bag,["screening","Screening Points","screeningPoints"]),
    remarks:              pick(bag,["remarks","Remarks"]),
    website:              pick(bag,["website","Website Link","websiteLink"]),
    address:              pick(bag,["address","Address","Full Address"]),
    locationLink:         pick(bag,["locationLink","Location Link"]),
    city:                 pick(bag,["city","City"]),
    status:               pick(bag,["status","Vacancy Status","vacancyStatus"]),
    jdLink:               pick(bag,["jdLink","JD Link","jdPdfUrl","jdUrl"]),
    jdType:               pick(bag,["jdType","JD Type","jdtype"]),
    jdViewLink:           pick(bag,["jdViewLink"]),
    companyJdLink:        pick(bag,["companyJdLink","Company JD"]),

    // ── Columns AB – AJ ──
    teamSize:             pick(bag,["teamSize","Team Size","team"]),
    ageRange:             pick(bag,["ageRange","Age Range","Preferable Age Range","age"]),
    bond:                 pick(bag,["bond","Bond","Bond Period","bondPeriod"]),
    companyBenefits:      pick(bag,["companyBenefits","Company Benefits","benefits"]),
    onlyLocal:            pick(bag,["onlyLocal","Only Local Candidates","localOnly"]),
    teamLeader:           pick(bag,["teamLeader","Team Leader","TL","tlName"]),
    interviewAddress:     pick(bag,["interviewAddress","Interview Address"]),
    interviewLocation:    pick(bag,["interviewLocation","Interview Location","Interview Location Link","interviewLocationLink","interviewLink"]),

    spocName:             pick(bag,["spocName","SPOC Name","contactPerson"]),
    spocNo:               pick(bag,["spocNo","SPOC No","contactNo","phone"]),
    logs:                 pick(bag,["logs","history","Candidate History"])
  };

  // Pre-built text used by the search box (job content only)
  job._search=buildSearchText(job);
  return job;
}

// ── Banner + diagnostics ─────────────────────────────
function backendWarning(jobs){
  if(!jobs.length){
    return '<div class="backend-warn">The script returned <b>0 vacancies</b>. '+
      'Either the deployed script is an older version, or it is reading a different tab. '+
      '<button class="diag-btn" onclick="runDiagnostics()">Run diagnostics</button><div id="diagOut"></div></div>';
  }

  var newCols=jobs.some(function(j){
    return has(j.aboutCompany)||has(j.aboutRole)||has(j.responsibilities)||has(j.coreRequirements);
  });
  var titles=jobs.some(function(j){ return has(j.jobTitle); });
  var spoc  =jobs.some(function(j){ return has(j.spocName)||has(j.spocNo); });
  var logs  =jobs.some(function(j){ return has(j.logs); });
  var extra =jobs.some(function(j){
    return has(j.teamSize)||has(j.ageRange)||has(j.bond)||has(j.onlyLocal)||has(j.teamLeader)||has(j.interviewAddress)||has(j.interviewLocation);
  });

  if(newCols&&titles&&spoc&&logs&&extra) return "";

  var missing=[];
  if(!titles||!newCols) missing.push("Job Title / About / Requirements");
  if(!spoc) missing.push("SPOC name and number");
  if(!logs) missing.push("Progress Tracker logs");
  if(!extra) missing.push("Team Size / Age / Bond / Only Local / Interview Address / Interview Location / TL (AB–AJ) — the script link is still running old code");

  return '<div class="backend-warn">Jobs are loading, but nothing is coming through for: <b>'+esc(missing.join(", "))+'</b>.'+
    '<div style="margin-top:10px"><button class="diag-btn" onclick="runDiagnostics()">Run diagnostics</button></div>'+
    '<div id="diagOut"></div></div>';
}

function runDiagnostics(){
  var out=document.getElementById("diagOut");
  if(!out) return;
  out.innerHTML='<div class="diag-verdict">Reading the sheets...</div>';

  var url=SCRIPT_URL+(SCRIPT_URL.indexOf("?")===-1?"?":"&")+"action=debug&token="+encodeURIComponent(teamToken());

  fetch(url,{cache:"no-store"})
    .then(function(r){return r.json();})
    .then(function(d){
      var verdict;
      if(d.error) verdict="Script error: "+d.error;
      else if(!d.columnMapping) verdict="The deployed web app is still the OLD script — it has no debug endpoint. Push a new deployment version.";
      else if(d.rowsThatPassFilter===0) verdict="All rows are hidden by their Vacancy Status value.";
      else if(d.spoc&&d.spoc.error) verdict="SPOC file could not be opened: "+d.spoc.error;
      else if(d.spoc&&d.spoc.companiesLoaded===0) verdict="SPOC sheet opened but 0 companies loaded — check the tab name and header row.";
      else if(d.progressTracker&&d.progressTracker.found===false) verdict='No tab named "Lined-Up" found in either file.';
      else if(d.progressTracker&&d.progressTracker.companiesLoaded===0) verdict="Lined-Up opened but 0 companies loaded — check the Company column header.";
      else verdict="Everything loaded. If one card is blank, that company name is spelled differently in the SPOC / Progress Tracker sheet.";

      out.innerHTML='<div class="diag-verdict">'+esc(verdict)+'</div><div class="diag-box">'+esc(JSON.stringify(d,null,2))+"</div>";
    })
    .catch(function(err){
      out.innerHTML='<div class="diag-verdict">Could not reach the script: '+esc(err.message)+"</div>";
    });
}

// ── Load ─────────────────────────────────────────────
function fetchJobs(){
  document.getElementById("jobGallery").innerHTML='<p class="no-jobs">Loading jobs...</p>';

  fetch(SCRIPT_URL+(SCRIPT_URL.indexOf("?")===-1?"?":"&")+"action=teamJobs&token="+encodeURIComponent(teamToken()),{cache:"no-store"})
    .then(function(r){return r.json();})
    .then(function(data){
      if(data&&data.error==="auth"){
        if(window.wsTeamLogout) window.wsTeamLogout("Your session has ended. Please log in again.");
        return;
      }
      if(data&&data.error) throw new Error(data.error);
      if(!Array.isArray(data)) throw new Error("Unexpected response format");

      allJobs=data.map(normalizeJob);

      var warn=document.getElementById("backendWarn");
      if(warn) warn.innerHTML=backendWarning(allJobs);

      buildDropdown("categoryFilter","All Categories","category");
      buildDropdown("companyFilter","All Companies","company");
      buildDropdown("cityFilter","All Cities","city");
      applyFilters();
    })
    .catch(function(err){
      document.getElementById("jobGallery").innerHTML=
        '<p class="no-jobs">Could not load jobs: '+esc(err.message)+"</p>";
    });
}

function buildDropdown(id,allLabel,field){
  var sel=document.getElementById(id);
  if(!sel) return;
  var cur=sel.value;
  var set={};

  allJobs.forEach(function(j){
    if(has(j[field])) set[txt(j[field])]=true;
  });

  sel.innerHTML='<option value="">'+allLabel+"</option>";

  Object.keys(set).sort().forEach(function(c){
    var o=document.createElement("option");
    o.value=c; o.textContent=c;
    sel.appendChild(o);
  });

  if(cur) sel.value=cur;
}

function isFresherJob(j){
  var t=(j.applicantType+" "+j.experience).toLowerCase();
  return t.indexOf("fresher")!==-1||t.indexOf("intern")!==-1||t.indexOf("trainee")!==-1;
}

function applyFilters(){
  var searchRaw=document.getElementById("searchBox").value.toLowerCase().trim();
  // Every word typed must appear somewhere in the job's content (any order)
  var terms=searchRaw?searchRaw.split(/\s+/).filter(Boolean):[];

  var category=document.getElementById("categoryFilter").value;
  var company=document.getElementById("companyFilter").value;
  var gender=document.getElementById("genderFilter").value;
  var city=document.getElementById("cityFilter").value;

  var jobs=allJobs.filter(function(j){
    if(!statusAllowed(j.status)) return false;

    if(terms.length){
      for(var i=0;i<terms.length;i++){
        if(j._search.indexOf(terms[i])===-1) return false;
      }
    }

    if(category&&j.category!==category) return false;
    if(company&&j.company!==company) return false;
    if(city&&j.city!==city) return false;

    if(gender){
      var jg=txt(j.gender).toLowerCase();
      if(jg&&jg!=="any"){
        var f=genderFlags(j.gender);
        if(!f.both){
          if(gender.toLowerCase()==="male"&&!f.male) return false;
          if(gender.toLowerCase()==="female"&&!f.female) return false;
        }
      }
    }

    if(expMode==="fresher"&&!isFresherJob(j)) return false;

    return true;
  });

  jobs.sort(function(a,b){ return dateValue(b.date)-dateValue(a.date); });

  render(jobs);
}

// ── Copy to clipboard ────────────────────────────────
function fallbackCopy(text){
  var ta=document.createElement("textarea");
  ta.value=text;
  ta.setAttribute("readonly","");
  ta.style.position="fixed";
  ta.style.top="-1000px";
  document.body.appendChild(ta);
  ta.select();
  var ok=false;
  try{ ok=document.execCommand("copy"); }catch(e){ ok=false; }
  document.body.removeChild(ta);
  return ok;
}

function flashCopied(btn){
  if(!btn) return;
  var old=btn.getAttribute("data-label")||btn.textContent;
  btn.setAttribute("data-label",old);
  btn.classList.add("copied");
  btn.textContent="Copied ✓";
  setTimeout(function(){
    btn.classList.remove("copied");
    btn.textContent=old;
  },1400);
}

function copyText(text,btn){
  if(!text) return;
  if(navigator.clipboard&&window.isSecureContext){
    navigator.clipboard.writeText(text)
      .then(function(){ flashCopied(btn); })
      .catch(function(){ if(fallbackCopy(text)) flashCopied(btn); });
  }else{
    if(fallbackCopy(text)) flashCopied(btn);
  }
}

// Copy one field: <button data-job="3" data-field="interviewAddress">
function copyField(btn){
  var j=shownJobs[parseInt(btn.getAttribute("data-job"),10)];
  if(!j) return;
  copyText(txt(j[btn.getAttribute("data-field")]),btn);
}

// Copy the whole details block as one message
function copyAllDetails(btn){
  var j=shownJobs[parseInt(btn.getAttribute("data-job"),10)];
  if(!j) return;

  var parts=[];
  if(has(j.jobTitle))          parts.push("Job: "+txt(j.jobTitle));
  if(has(j.company))           parts.push("Company: "+txt(j.company));
  if(has(j.companyBenefits))   parts.push("Benefits: "+txt(j.companyBenefits));
  if(has(j.onlyLocal))         parts.push("Only Local Candidates: "+txt(j.onlyLocal));
  if(has(j.interviewAddress))  parts.push("Interview Address: "+txt(j.interviewAddress));
  if(has(j.interviewLocation)) parts.push("Interview Location: "+txt(j.interviewLocation));
  if(has(j.spocName))          parts.push("SPOC Name: "+txt(j.spocName));
  if(has(j.spocNo))            parts.push("SPOC No: "+txt(j.spocNo));
  if(has(j.address))           parts.push("Company Address: "+txt(j.address));
  if(has(j.locationLink))      parts.push("Company Location: "+txt(j.locationLink));

  copyText(parts.join("\n"),btn);
}

// ── Inline panels ────────────────────────────────────
function isUrl(v){ return /^https?:\/\//i.test(txt(v)); }

function detailRow(label,val,idx,field,kind){
  if(!has(val)) return "";
  var v=txt(val);
  var shown;

  if(kind==="tel")
    shown="<a href='tel:"+esc(v.replace(/\s+/g,""))+"'>"+esc(v)+"</a>";
  else if(kind==="map"&&isUrl(v))
    shown="<a href='"+esc(v)+"' target='_blank' rel='noopener'>Open in Google Maps</a>";
  else
    shown=esc(v);

  return '<div class="info-row">'+
    '<span class="info-key">'+esc(label)+'</span>'+
    '<span class="info-val">'+shown+'</span>'+
    '<button class="copy-btn" data-job="'+idx+'" data-field="'+field+'" onclick="copyField(this)">Copy</button>'+
  "</div>";
}

function detailsPanel(j,idx){
  var interview=
    detailRow("Interview Address",j.interviewAddress,idx,"interviewAddress","text")+
    detailRow("Interview Location",j.interviewLocation,idx,"interviewLocation","map");

  var contact=
    detailRow("SPOC Name",j.spocName,idx,"spocName","text")+
    detailRow("SPOC No",j.spocNo,idx,"spocNo","tel")+
    detailRow("Address",j.address,idx,"address","text")+
    detailRow("Location",j.locationLink,idx,"locationLink","map");

  var body="";
  body+='<div class="panel-sub">Interview</div>'+
    (interview||'<div class="panel-empty">No interview address or location added in the sheet.</div>');
  body+='<div class="panel-sub">Contact</div>'+
    (contact||'<div class="panel-empty">No SPOC added for this job in the sheet, and none found in the SPOC sheet.</div>');

  var copyAll=(interview||contact)
    ? '<button class="copy-btn all" data-job="'+idx+'" onclick="copyAllDetails(this)">Copy All</button>'
    : "";

  return '<div class="card-panel panel-det">'+
    '<div class="panel-head"><span class="panel-title">Details</span>'+
      '<span class="panel-actions">'+copyAll+
      '<button class="panel-close" onclick="closePanel(this)">&#10005;</button></span>'+
    "</div>"+
    body+"</div>";
}

function logsPanel(j){
  var logs=txt(j.logs);
  var body;

  if(!logs){
    body='<div class="panel-empty">No entries for this company in the Progress Tracker.</div>';
  }else{
    var lines=logs.split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
    body='<div class="log-scroll">'+
      lines.map(function(l){return '<div class="log-line">'+esc(l)+"</div>";}).join("")+
      "</div>";
  }

  return '<div class="card-panel panel-log">'+
    '<div class="panel-head"><span class="panel-title">Company Logs</span>'+
    '<button class="panel-close" onclick="closePanel(this)">&#10005;</button></div>'+
    body+"</div>";
}

function togglePanel(btn,kind){
  var card=btn.closest(".job-card");
  if(!card) return;
  var target=card.querySelector(".panel-"+kind);
  var other =card.querySelector(".panel-"+(kind==="det"?"log":"det"));
  if(other) other.classList.remove("open");
  if(target) target.classList.toggle("open");
}

function closePanel(btn){
  var panel=btn.closest(".card-panel");
  if(panel) panel.classList.remove("open");
}

// ── Expand / collapse ────────────────────────────────
var EXPAND_LABEL  ='Expand <span class="chev">&#9660;</span>';
var COLLAPSE_LABEL='Collapse <span class="chev">&#9660;</span>';

function toggleExpand(btn){
  var card=btn.closest(".job-card");
  if(!card) return;
  var box=card.querySelector(".card-expand");
  if(!box) return;

  var open=!box.classList.contains("open");
  box.classList.toggle("open",open);
  btn.classList.toggle("open",open);
  btn.innerHTML=open?COLLAPSE_LABEL:EXPAND_LABEL;

  // Closing the card also closes Details / Logs panels
  if(!open){
    var panels=card.querySelectorAll(".card-panel.open");
    for(var i=0;i<panels.length;i++) panels[i].classList.remove("open");
  }
}

// ── JD preview window ────────────────────────────────
// Turns a Google Drive / Docs link into a preview link and a download link.
function jdUrls(url){
  var doc=url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([\w-]{20,})/);
  if(doc){
    var base="https://docs.google.com/"+doc[1]+"/d/"+doc[2];
    return {view:base+"/preview",
            download:base+(doc[1]==="presentation"?"/export/pdf":"/export?format=pdf")};
  }
  var file=url.match(/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/);
  if(file){
    return {view:"https://drive.google.com/file/d/"+file[1]+"/preview",
            download:"https://drive.google.com/uc?export=download&id="+file[1]};
  }
  return {view:"",download:url};   // other websites usually block previews
}

function jdButton(label,link,j){
  var url=txt(link).trim();
  if(!/^https?:\/\//i.test(url))
    return '<button class="card-btn dl off" type="button">No '+esc(label)+"</button>";
  var name=[label,txt(j.jobTitle),txt(j.company)].filter(Boolean).join(" · ");
  return '<button class="card-btn dl" type="button" data-jd="'+esc(url)+'" data-title="'+esc(name)+'">'+esc(label)+"</button>";
}

function openJd(url,title){
  closeJd();
  var u=jdUrls(url);
  var box=document.createElement("div");
  box.className="jd-overlay";
  box.id="jdOverlay";
  box.innerHTML=
    '<div class="jd-window" role="dialog" aria-modal="true" aria-label="JD preview">'+
      '<div class="jd-head">'+
        '<span class="jd-title">'+esc(title)+"</span>"+
        '<a class="jd-act primary" href="'+esc(u.download)+'" target="_blank" rel="noopener">'+(u.view?"Download":"Open link")+"</a>"+
        '<a class="jd-act" href="'+esc(url)+'" target="_blank" rel="noopener">New tab</a>'+
        '<button class="jd-act" type="button" data-jd-close>Close ✕</button>'+
      "</div>"+
      (u.view
        ? '<iframe class="jd-frame" src="'+esc(u.view)+'" title="'+esc(title)+'"></iframe>'
        : '<p class="jd-none">This link cannot be previewed here. Use “Open link”.</p>')+
    "</div>";
  document.body.appendChild(box);
  document.body.style.overflow="hidden";
  box.querySelector("[data-jd-close]").focus();
}

function closeJd(){
  var box=document.getElementById("jdOverlay");
  if(box){ box.remove(); document.body.style.overflow=""; }
}

document.addEventListener("click",function(e){
  var b=e.target.closest("[data-jd]");
  if(b){ openJd(b.getAttribute("data-jd"),b.getAttribute("data-title")); return; }
  if(e.target.id==="jdOverlay"||e.target.closest("[data-jd-close]")) closeJd();
});

// ── Render ───────────────────────────────────────────
function render(jobs){
  var g=document.getElementById("jobGallery");
  var note=document.getElementById("countNote");

  shownJobs=jobs;
  g.innerHTML="";
  if(note) note.textContent=jobs.length?(jobs.length+(jobs.length===1?" open job":" open jobs")):"";

  if(!jobs.length){
    g.innerHTML='<p class="no-jobs">No jobs found.</p>';
    return;
  }

  jobs.forEach(function(j,idx){

    var card=document.createElement("div");
    card.className="job-card";

    card.innerHTML=
      '<div class="card-top-row">'+
        '<h3 class="card-title">'+esc(txt(j.jobTitle)||"Job Opening")+"</h3>"+
        '<div class="top-badges">'+
          statusBadge(j.status)+
          prefBadge(j.preferences)+
          tlBadge(j.teamLeader)+
        "</div>"+
      "</div>"+

      '<div class="tag-row">'+
        simpleTag(j.salary,"tag-salary")+
        simpleTag(j.experience,"tag-exp")+
        genderTag(j.gender)+
        benefitsTag(j.companyBenefits)+
        localTag(j.onlyLocal)+
        vacancyTag(j.vacancies)+
        teamTag(j.teamSize)+
        ageTag(j.ageRange)+
        bondTag(j.bond)+
        jdTypeTag(j.jdType)+
      "</div>"+

      '<div class="detail-block">'+
        line("Company",j.company)+
        line("Industry",j.industry)+
        line("Work Location",j.location)+
        line("Working Shift",j.timing)+
        line("Address",j.address)+
        lineLink("Website Link",j.website,txt(j.website).replace(/^https?:\/\/(www\.)?/,"").split("/")[0])+
        lineLink("Location Link",j.locationLink,"Open in Google Maps")+
        line("Onboarding Date",fmtDate(j.date))+
      "</div>"+

      (window.shareJdButton?window.shareJdButton(j,idx):"")+

      '<button class="expand-btn" onclick="toggleExpand(this)">'+EXPAND_LABEL+"</button>"+

      '<div class="card-expand">'+
        section("About Company",j.aboutCompany)+
        section("About Role",j.aboutRole)+
        section("Key Responsibilities",j.responsibilities)+
        section("Core Requirements",j.coreRequirements)+
        section("Specific Requirements",j.specificRequirements)+
        section("Screening Points",j.screening)+
        section("Remarks",j.remarks)+

        '<div class="card-btns">'+
          jdButton("Work Sarthi JD",j.jdViewLink||j.jdLink,j)+
          jdButton("Company JD",j.companyJdLink,j)+
          '<button class="card-btn" onclick="togglePanel(this,\'det\')">Details</button>'+
          '<button class="card-btn" onclick="togglePanel(this,\'log\')">Logs</button>'+
        "</div>"+

        detailsPanel(j,idx)+
        logsPanel(j)+
      "</div>";

    g.appendChild(card);
  });
}

// ── Events ───────────────────────────────────────────
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){
    if(document.getElementById("jdOverlay")){ closeJd(); return; }
    var open=document.querySelectorAll(".card-panel.open");
    for(var i=0;i<open.length;i++) open[i].classList.remove("open");
  }
});

document.querySelectorAll(".exp-btn").forEach(function(btn){
  btn.onclick=function(){
    document.querySelectorAll(".exp-btn").forEach(function(b){b.classList.remove("active");});
    btn.classList.add("active");
    expMode=btn.dataset.mode;
    applyFilters();
  };
});

document.querySelectorAll(".view-btn").forEach(function(btn){
  btn.onclick=function(){
    document.querySelectorAll(".view-btn").forEach(function(b){b.classList.remove("active");});
    btn.classList.add("active");
    if(btn.dataset.cols==="1") document.body.classList.add("one-col");
    else document.body.classList.remove("one-col");
  };
});

document.addEventListener("input",function(e){
  if(e.target.matches&&e.target.matches("#searchBox,#categoryFilter,#companyFilter,#genderFilter,#cityFilter"))
    applyFilters();
});

document.addEventListener("change",function(e){
  if(e.target.matches&&e.target.matches("#categoryFilter,#companyFilter,#genderFilter,#cityFilter"))
    applyFilters();
});

// fetchJobs() is started by team.js after a successful login.
