/* Public job board — carried over from the original board; reads ?action=public (public fields only). */
/* ── PASTE YOUR WEB APP /exec URL HERE ── */
var SCRIPT_URL = (window.WS_CONFIG && window.WS_CONFIG.SCRIPT_URL) || "";

/* ── WhatsApp number for "Apply Now" (country code + number, no + or spaces) ── */
var WHATSAPP_NO = (window.WS_CONFIG && window.WS_CONFIG.WHATSAPP) || "";

var allJobs = [];
var expMode = "all";

// Only jobs whose Vacancy Status (column Y) matches one of these are shown.
var ALLOWED_STATUSES = ["Open","Low Priority","Hold"];

// PUBLIC VERSION: these fields are wiped as soon as data loads,
// so they are never shown and never searchable.
var PRIVATE_FIELDS = ["spocName","spocNo","logs","screening","remarks","address","locationLink",
                      "company","website","preferences","specificRequirements"];

function stripPrivate(j){
  PRIVATE_FIELDS.forEach(function(f){ j[f]=""; });
  return j;
}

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

// ── Logo (actual Work Sarthi logo) ─────────────────
var LOGO_SRC="data:image/jpeg;base64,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";
var LOGO_IMG='<img src="'+LOGO_SRC+'" alt="Work Sarthi">';

var WA_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z"/></svg>';

// ── WhatsApp message for Apply Now ───────────────────
function whatsappLink(j){
  var parts=["Hello Work Sarthi, I want to apply for this job:",""];
  function add(label,val){ if(has(val)) parts.push("*"+label+":* "+txt(val)); }

  add("Job Title",j.jobTitle||"Job Opening");
  add("Category",j.category);
  add("Industry",j.industry);
  add("City",j.city);
  add("Work Location",j.location);
  add("Salary",j.salary);
  add("Experience",j.experience);
  add("Working Shift",j.timing);
  add("Gender",j.gender);
  add("Vacancies",j.vacancies);

  parts.push("","My Name: ","My Experience: ");

  return "https://wa.me/"+(WHATSAPP_NO||"")+"?text="+encodeURIComponent(parts.join("\n"));
}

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

// ── Tags ─────────────────────────────────────────────
function simpleTag(val,cls){
  if(!has(val)) return "";
  return '<span class="tag '+cls+'">'+esc(txt(val))+"</span>";
}

/* "female" literally contains "male", so strip "female" first,
   then look for a leftover "male". */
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

// Is this job's status one we're allowed to display?
function statusAllowed(s){
  var sl=txt(s).toLowerCase();
  return ALLOWED_STATUSES.map(function(x){return x.toLowerCase();}).indexOf(sl)!==-1;
}

// ── Dates ────────────────────────────────────────────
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

function normalizeJob(raw){
  var bag={};
  Object.keys(raw).forEach(function(k){ bag[normKey(k)]=raw[k]; });

  return {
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
    spocName:             pick(bag,["spocName","SPOC Name","contactPerson"]),
    spocNo:               pick(bag,["spocNo","SPOC No","contactNo","phone"]),
    logs:                 pick(bag,["logs","history","Candidate History"])
  };
}

// ── Load ─────────────────────────────────────────────
function fetchJobs(){
  document.getElementById("jobGallery").innerHTML='<p class="no-jobs">Loading jobs...</p>';

  fetch(SCRIPT_URL+(SCRIPT_URL.indexOf("?")===-1?"?":"&")+"action=public",{cache:"no-store"})
    .then(function(r){return r.json();})
    .then(function(data){
      if(data&&data.error) throw new Error(data.error);
      if(!Array.isArray(data)) throw new Error("Unexpected response format");

      allJobs=data.map(normalizeJob).map(stripPrivate);

      buildDropdown("categoryFilter","All Categories","category");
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
  var search=document.getElementById("searchBox").value.toLowerCase();
  var category=document.getElementById("categoryFilter").value;
  var gender=document.getElementById("genderFilter").value;
  var city=document.getElementById("cityFilter").value;

  var jobs=allJobs.filter(function(j){
    if(!statusAllowed(j.status)) return false;

    if(search&&Object.keys(j).filter(function(k){return k!=="status";}).map(function(k){return j[k];}).join(" ").toLowerCase().indexOf(search)===-1) return false;
    if(category&&j.category!==category) return false;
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

// ── See Details (expand / collapse) ──────────────────
var DETAILS_LABEL='See Details <span class="chev">&#9660;</span>';
var HIDE_LABEL   ='Hide Details <span class="chev">&#9660;</span>';

function toggleExpand(btn){
  var card=btn.closest(".job-card");
  if(!card) return;
  var box=card.querySelector(".card-expand");
  if(!box) return;

  var open=!box.classList.contains("open");
  box.classList.toggle("open",open);
  btn.classList.toggle("open",open);
  btn.innerHTML=open?HIDE_LABEL:DETAILS_LABEL;
}

// ── Render ───────────────────────────────────────────
function render(jobs){
  var g=document.getElementById("jobGallery");
  var note=document.getElementById("countNote");

  g.innerHTML="";
  if(note) note.textContent=jobs.length?(jobs.length+(jobs.length===1?" open job":" open jobs")):"";

  if(!jobs.length){
    g.innerHTML='<p class="no-jobs">No jobs found.</p>';
    return;
  }

  jobs.forEach(function(j){

    var hasMore=has(j.aboutCompany)||has(j.aboutRole)||has(j.responsibilities)||has(j.coreRequirements);

    var card=document.createElement("div");
    card.className="job-card";

    card.innerHTML=
      '<div class="card-top-row">'+
        '<div class="card-logo">'+LOGO_IMG+'</div>'+
        '<div class="card-head-text">'+
          '<h3 class="card-title">'+esc(txt(j.jobTitle)||"Job Opening")+"</h3>"+
        "</div>"+
      "</div>"+

      '<div class="tag-row">'+
        simpleTag(j.salary,"tag-salary")+
        simpleTag(j.experience,"tag-exp")+
        genderTag(j.gender)+
        vacancyTag(j.vacancies)+
      "</div>"+

      '<div class="detail-block">'+
        line("Industry",j.industry)+
        line("Work Location",j.location)+
        line("Working Shift",j.timing)+
      "</div>"+

      '<div class="action-row">'+
        '<a class="apply-btn" href="'+esc(whatsappLink(j))+'" target="_blank" rel="noopener">'+WA_ICON+'Apply Now</a>'+
        '<button class="details-btn" onclick="toggleExpand(this)">'+DETAILS_LABEL+"</button>"+
      "</div>"+

      '<div class="card-expand">'+
        (hasMore
          ? section("About Company",j.aboutCompany)+
            section("About Role",j.aboutRole)+
            section("Key Responsibilities",j.responsibilities)+
            section("Core Requirements",j.coreRequirements)
          : '<p class="info-line" style="margin-top:10px">More details will be shared on WhatsApp.</p>')+

      "</div>";

    g.appendChild(card);
  });
}

// ── Events ───────────────────────────────────────────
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
  if(e.target.matches&&e.target.matches("#searchBox,#categoryFilter,#genderFilter,#cityFilter"))
    applyFilters();
});

document.addEventListener("change",function(e){
  if(e.target.matches&&e.target.matches("#categoryFilter,#genderFilter,#cityFilter"))
    applyFilters();
});

(function(){
  try{
    var q=new URLSearchParams(location.search).get("q");
    if(q){ var sb=document.getElementById("searchBox"); if(sb) sb.value=q; }
  }catch(e){}
})();

fetchJobs();
