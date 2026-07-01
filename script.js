/* ============================================================
   STATE & DEFAULT DATA — diadaptasi dari dokumen SPK Cloud Storage
   ============================================================ */
const DEFAULT_CRITERIA = [
    { id:"c1", name:"Kapasitas Penyimpanan Gratis", desc:"Skala 1-5, semakin besar semakin baik", weight:25, type:"benefit" },
    { id:"c2", name:"Harga Langganan",               desc:"Skala 1-5, semakin murah nilainya semakin baik", weight:20, type:"cost" },
    { id:"c3", name:"Keamanan Data",                 desc:"Skala 1-5, semakin aman semakin baik", weight:25, type:"benefit" },
    { id:"c4", name:"Kemudahan Penggunaan",           desc:"Skala 1-5, semakin mudah semakin baik", weight:15, type:"benefit" },
    { id:"c5", name:"Fitur Kolaborasi",               desc:"Skala 1-5, semakin lengkap semakin baik", weight:15, type:"benefit" },
];

const DEFAULT_ALTERNATIVES = [
    { id:"A1", name:"Google Drive",      c1:5, c2:4, c3:5, c4:5, c5:5 },
    { id:"A2", name:"Microsoft OneDrive",c1:4, c2:4, c3:5, c4:5, c5:5 },
    { id:"A3", name:"Dropbox",           c1:2, c2:3, c3:5, c4:4, c5:4 },
    { id:"A4", name:"MEGA",              c1:5, c2:5, c3:4, c4:4, c5:3 },
    { id:"A5", name:"iCloud Drive",      c1:3, c2:4, c3:5, c4:4, c5:4 },
];

let alternatives = JSON.parse(JSON.stringify(DEFAULT_ALTERNATIVES));
let criteria = JSON.parse(JSON.stringify(DEFAULT_CRITERIA));
let criteriaCounter = DEFAULT_CRITERIA.length;
let results = null;
let barChart = null;
let radarChart = null;

/* ---------- UTIL ---------- */
function showToast(msg, type="success"){
    const stack = document.getElementById("toast-stack");
    const el = document.createElement("div");
    let border = "border-ocean-500 text-ocean-600 dark:text-ocean-400";
    let icon = "fa-circle-check";
    if(type==="error"){ border="border-rose-500 text-rose-600 dark:text-rose-400"; icon="fa-triangle-exclamation"; }
    else if(type==="warning"){ border="border-amber-500 text-amber-600 dark:text-amber-500"; icon="fa-circle-exclamation"; }
    else if(type==="info"){ border="border-violet-500 text-violet-600 dark:text-violet-400"; icon="fa-circle-info"; }
    el.className = `flex items-center gap-3 px-4 py-3.5 rounded-xl border-l-4 shadow-xl bg-white dark:bg-slate-800 ${border} font-semibold text-sm transition-all duration-300 transform translate-x-20 opacity-0 pointer-events-auto max-w-sm`;
    el.innerHTML = `<i class="fa-solid ${icon} text-lg"></i><div class="flex-grow">${msg}</div><button class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-2"><i class="fa-solid fa-xmark"></i></button>`;
    stack.appendChild(el);
    setTimeout(()=>el.classList.remove("translate-x-20","opacity-0"),10);
    const close=()=>{ el.classList.add("translate-x-20","opacity-0"); setTimeout(()=>el.remove(),300); };
    el.querySelector("button").addEventListener("click", close);
    setTimeout(()=>{ if(el.parentNode) close(); }, 4000);
}

function getUnitOrScale(desc){
    if(!desc) return "";
    return desc;
}

/* ---------- THEME ---------- */
const themeBtn = document.getElementById("theme-btn");
const themeIcon = document.getElementById("theme-icon");
function initTheme(){
    if(localStorage.getItem("cs-theme")==="dark" || (!("cs-theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches)){
        document.documentElement.classList.add("dark"); themeIcon.className="fa-solid fa-sun text-sm";
    } else {
        document.documentElement.classList.remove("dark"); themeIcon.className="fa-solid fa-moon text-sm";
    }
}
themeBtn.addEventListener("click", ()=>{
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("cs-theme", isDark ? "dark":"light");
    themeIcon.className = isDark ? "fa-solid fa-sun text-sm" : "fa-solid fa-moon text-sm";
    showToast(isDark ? "Tema gelap diaktifkan" : "Tema terang diaktifkan", "info");
    if(results){ renderBarChart(); if(!document.getElementById("view-compare").classList.contains("hidden")) renderRadar(); }
});

/* ---------- TAB NAVIGATION ---------- */
const tabViews = { dashboard:"view-dashboard", input:"view-input", matrix:"view-matrix", norm:"view-norm", pref:"view-pref", compare:"view-compare", detail:"view-detail" };
function activateTabStyles(tab){
    document.querySelectorAll(".tab-btn").forEach(btn=>{
        if(btn.dataset.tab===tab){
            btn.className = "tab-btn active shrink-0 flex items-center gap-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-all bg-ocean-600 text-white shadow-sm";
        } else {
            btn.className = "tab-btn shrink-0 flex items-center gap-2 px-4 py-2 rounded-t-xl text-xs font-bold transition-all text-slate-500 dark:text-slate-400 hover:bg-ocean-50 dark:hover:bg-ocean-900/40 hover:text-ocean-600";
        }
    });
}
function switchTab(tab){
    Object.values(tabViews).forEach(id=>document.getElementById(id).classList.add("hidden"));
    const viewId = tabViews[tab] || tabViews.dashboard;
    document.getElementById(viewId).classList.remove("hidden");
    activateTabStyles(tab);
    if(["matrix","norm","pref","compare","detail"].includes(tab)){
        const view = document.getElementById(viewId);
        const notice = view.querySelector(".notice-empty");
        const content = tab==="compare" ? document.getElementById("compare-panel") :
                         tab==="detail" ? document.getElementById("detail-steps") :
                         view.querySelector(".tbl-wrap");
        if(!results){
            if(notice) notice.classList.remove("hidden");
            if(content) content.classList.add("hidden");
        } else {
            if(notice) notice.classList.add("hidden");
            if(content) content.classList.remove("hidden");
            if(tab==="compare") renderRadar();
        }
    }
    window.scrollTo({top:0, behavior:"smooth"});
}
document.querySelectorAll(".tab-btn").forEach(btn=>btn.addEventListener("click", ()=>switchTab(btn.dataset.tab)));
activateTabStyles("dashboard");

/* ---------- RENDER: ALTERNATIVES TABLE ---------- */
const altBody = document.getElementById("alt-body");
function renderAltHead(){
    const thead = altBody.closest("table").querySelector("thead tr");
    thead.innerHTML = `<th class="py-3.5 px-5 w-16">Kode</th><th class="py-3.5 px-5">Layanan</th>`;
    criteria.forEach(c=>{ thead.innerHTML += `<th class="py-3.5 px-5 text-right">${c.name}</th>`; });
    thead.innerHTML += `<th class="py-3.5 px-5 text-center w-16">Aksi</th>`;
}
function renderAlternatives(){
    renderAltHead();
    document.getElementById("stat-alt-count").textContent = alternatives.length;
    altBody.innerHTML = "";
    alternatives.forEach((alt, idx)=>{
        const tr = document.createElement("tr");
        tr.className = "hover:bg-ocean-50/40 dark:hover:bg-ocean-900/20 transition-colors";
        let cells = criteria.map(c=>{
            const val = alt[c.id] !== undefined ? alt[c.id] : 0;
            return `<td class="py-3 px-5"><input type="number" min="1" max="5" step="1" value="${val}" data-field="${c.id}" data-index="${idx}" class="alt-input text-right w-full bg-transparent border-b border-transparent hover:border-slate-300 focus:border-ocean-500 focus:outline-none py-1 font-medium"></td>`;
        }).join("");
        tr.innerHTML = `
            <td class="py-3 px-5 font-mono text-xs font-semibold text-slate-500">${alt.id}</td>
            <td class="py-3 px-5"><input type="text" value="${alt.name}" data-field="name" data-index="${idx}" class="alt-input w-full bg-transparent border-b border-transparent hover:border-slate-300 focus:border-ocean-500 focus:outline-none py-1 text-slate-800 dark:text-slate-100 font-semibold" placeholder="Nama layanan"></td>
            ${cells}
            <td class="py-3 px-5 text-center"><button data-index="${idx}" class="btn-del-alt text-rose-500 hover:text-rose-700 dark:text-rose-400 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all" title="Hapus"><i class="fa-solid fa-trash"></i></button></td>
        `;
        altBody.appendChild(tr);
    });
    altBody.querySelectorAll(".alt-input").forEach(inp=>inp.addEventListener("input", handleAltChange));
    altBody.querySelectorAll(".btn-del-alt").forEach(btn=>{
        btn.addEventListener("click", handleDelAlt);
        if(alternatives.length<=2){ btn.disabled=true; btn.classList.add("opacity-30","cursor-not-allowed"); }
    });
}
function handleAltChange(e){
    const field = e.target.dataset.field, idx = +e.target.dataset.index;
    let val = e.target.value;
    if(field!=="name"){
        val = val===""?0:parseFloat(val);
        if(val<0){ val=0; e.target.value=0; showToast("Nilai tidak boleh negatif!","warning"); }
    }
    alternatives[idx][field]=val;
    if(field==="name"){
        if(val.trim()==="") e.target.classList.add("border-b-rose-500"); else e.target.classList.remove("border-b-rose-500");
    }
}
function handleDelAlt(e){
    if(alternatives.length<=2){ showToast("Minimal 2 layanan diperlukan!","error"); return; }
    const idx = +e.currentTarget.dataset.index;
    const name = alternatives[idx].name || alternatives[idx].id;
    alternatives.splice(idx,1);
    alternatives.forEach((a,i)=>a.id="A"+(i+1));
    renderAlternatives();
    showToast(`Layanan "${name}" dihapus.`,"info");
}
document.getElementById("btn-reset-alt").addEventListener("click", ()=>{
    alternatives = JSON.parse(JSON.stringify(DEFAULT_ALTERNATIVES));
    renderAlternatives();
    showToast("Daftar layanan dikembalikan ke default.","info");
});

/* ---------- MODAL TAMBAH LAYANAN ---------- */
const modal = document.getElementById("modal-add");
function openModal(){
    const grid = document.getElementById("modal-crit-grid");
    grid.innerHTML = "";
    criteria.forEach(c=>{
        grid.innerHTML += `<div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"><i class="fa-solid fa-tag text-ocean-500 mr-1"></i> ${c.name}</label>
            <input type="number" min="1" max="5" id="modal-in-${c.id}" value="3" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-ocean-800 bg-slate-50 dark:bg-ocean-950/50 text-slate-800 dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ocean-500">
        </div>`;
    });
    document.getElementById("modal-name").value="";
    document.getElementById("modal-err").classList.add("hidden");
    modal.classList.remove("hidden"); modal.classList.add("flex");
    document.body.style.overflow="hidden";
    setTimeout(()=>document.getElementById("modal-name").focus(),100);
}
function closeModal(){ modal.classList.add("hidden"); modal.classList.remove("flex"); document.body.style.overflow=""; }
document.getElementById("btn-add-alt").addEventListener("click", openModal);
document.getElementById("modal-x").addEventListener("click", closeModal);
document.getElementById("modal-cancel").addEventListener("click", closeModal);
document.getElementById("modal-veil").addEventListener("click", closeModal);
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && !modal.classList.contains("hidden")) closeModal(); });
document.getElementById("modal-save").addEventListener("click", ()=>{
    const name = document.getElementById("modal-name").value.trim();
    const err = document.getElementById("modal-err"), errTxt = document.getElementById("modal-err-txt");
    if(!name){ err.classList.remove("hidden"); errTxt.textContent="Nama layanan tidak boleh kosong!"; return; }
    const newAlt = { id:"A"+(alternatives.length+1), name };
    let bad=false;
    criteria.forEach(c=>{ const v = parseFloat(document.getElementById(`modal-in-${c.id}`)?.value)||0; if(v<0) bad=true; newAlt[c.id]=v; });
    if(bad){ err.classList.remove("hidden"); errTxt.textContent="Nilai kriteria tidak boleh negatif!"; return; }
    err.classList.add("hidden");
    alternatives.push(newAlt);
    renderAlternatives();
    closeModal();
    showToast(`Layanan "${name}" (${newAlt.id}) ditambahkan!`,"success");
});

/* ---------- RENDER: CRITERIA TABLE ---------- */
function renderCriteria(){
    const tbody = document.getElementById("crit-body");
    tbody.innerHTML = "";
    criteria.forEach(c=>{
        const tr = document.createElement("tr");
        tr.className = "hover:bg-violet-50/40 dark:hover:bg-violet-900/10 transition-colors";
        const isBenefit = c.type==="benefit";
        tr.innerHTML = `
            <td class="py-3 px-5 font-mono text-xs font-bold text-violet-600 dark:text-violet-400">${c.id.toUpperCase()}</td>
            <td class="py-3 px-5">
                <input type="text" value="${c.name}" data-cid="${c.id}" data-field="name" class="crit-name w-full bg-transparent border-b border-transparent hover:border-slate-300 focus:border-violet-500 focus:outline-none py-1 text-sm font-semibold text-slate-800 dark:text-slate-100" placeholder="Nama kriteria">
                <input type="text" value="${c.desc}" data-cid="${c.id}" data-field="desc" class="crit-desc w-full bg-transparent border-b border-transparent hover:border-slate-300 focus:border-violet-500 focus:outline-none py-0.5 text-xs text-slate-400 dark:text-slate-500 mt-0.5" placeholder="Keterangan skala">
            </td>
            <td class="py-3 px-5 text-center">
                <select data-cid="${c.id}" class="crit-type text-xs font-bold rounded-full px-2.5 py-1 border focus:outline-none cursor-pointer ${isBenefit ? 'text-ocean-600 dark:text-ocean-400 bg-ocean-50 dark:bg-ocean-950/30 border-ocean-200 dark:border-ocean-800' : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'}">
                    <option value="benefit" ${isBenefit?'selected':''}>Benefit</option>
                    <option value="cost" ${!isBenefit?'selected':''}>Cost</option>
                </select>
            </td>
            <td class="py-3 px-5">
                <div class="flex items-center gap-2">
                    <div class="flex-grow h-2 bg-slate-100 dark:bg-violet-900/40 rounded-full overflow-hidden"><div class="h-full bg-violet-500 rounded-full transition-all duration-300" style="width:${c.weight}%" id="wbar-${c.id}"></div></div>
                    <input type="range" min="0" max="100" value="${c.weight}" data-cid="${c.id}" class="crit-slider w-20 accent-violet-600 cursor-pointer">
                </div>
            </td>
            <td class="py-3 px-5 text-center"><input type="number" min="0" max="100" value="${c.weight}" data-cid="${c.id}" class="crit-num w-14 text-center rounded-lg border border-slate-200 dark:border-violet-800 bg-slate-50 dark:bg-violet-950/50 text-sm font-bold text-violet-700 dark:text-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-500 py-1"></td>
            <td class="py-3 px-5 text-center"><button data-cid="${c.id}" class="btn-del-crit text-rose-500 hover:text-rose-700 dark:text-rose-400 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all"><i class="fa-solid fa-trash text-xs"></i></button></td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll(".crit-name,.crit-desc").forEach(inp=>inp.addEventListener("input", e=>{
        const cid=e.target.dataset.cid, field=e.target.dataset.field, crit=criteria.find(c=>c.id===cid);
        if(crit){ crit[field]=e.target.value.trim(); renderAlternatives(); }
    }));
    tbody.querySelectorAll(".crit-type").forEach(sel=>sel.addEventListener("change", e=>{
        const cid=e.target.dataset.cid, crit=criteria.find(c=>c.id===cid);
        if(crit){
            crit.type = e.target.value;
            const b = crit.type==="benefit";
            e.target.className = `crit-type text-xs font-bold rounded-full px-2.5 py-1 border focus:outline-none cursor-pointer ${b?'text-ocean-600 dark:text-ocean-400 bg-ocean-50 dark:bg-ocean-950/30 border-ocean-200 dark:border-ocean-800':'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'}`;
            showToast(`${crit.name} diubah ke ${crit.type.toUpperCase()}`,"info");
        }
    }));
    tbody.querySelectorAll(".crit-slider").forEach(sl=>sl.addEventListener("input", e=>{
        const cid=e.target.dataset.cid, val=parseInt(e.target.value)||0, crit=criteria.find(c=>c.id===cid);
        if(crit){
            crit.weight=val;
            const row=e.target.closest("tr");
            row.querySelector(".crit-num").value=val;
            document.getElementById(`wbar-${cid}`).style.width=val+"%";
            validateWeights();
        }
    }));
    tbody.querySelectorAll(".crit-num").forEach(inp=>inp.addEventListener("input", e=>{
        let val = parseInt(e.target.value)||0; if(val<0)val=0; if(val>100)val=100; e.target.value=val;
        const cid=e.target.dataset.cid, crit=criteria.find(c=>c.id===cid);
        if(crit){
            crit.weight=val;
            document.getElementById(`wbar-${cid}`).style.width=val+"%";
            e.target.closest("tr").querySelector(".crit-slider").value=val;
            validateWeights();
        }
    }));
    tbody.querySelectorAll(".btn-del-crit").forEach(btn=>btn.addEventListener("click", ()=>{
        if(criteria.length<=1){ showToast("Minimal harus ada 1 kriteria!","error"); return; }
        const cid=btn.dataset.cid, crit=criteria.find(c=>c.id===cid);
        criteria = criteria.filter(c=>c.id!==cid);
        renderCriteria(); renderAlternatives(); validateWeights();
        showToast(`Kriteria "${crit?.name||cid}" dihapus.`,"info");
    }));
    validateWeights();
}
document.getElementById("btn-add-crit").addEventListener("click", ()=>{
    criteriaCounter++;
    const newId = "c"+criteriaCounter;
    criteria.push({ id:newId, name:`Kriteria ${criteriaCounter}`, desc:"", weight:0, type:"benefit" });
    renderCriteria(); renderAlternatives(); validateWeights();
    showToast(`Kriteria "${newId.toUpperCase()}" ditambahkan!`,"success");
});

function validateWeights(){
    const total = criteria.reduce((s,c)=>s+(c.weight||0),0);
    document.getElementById("stat-weight-badge").textContent = total+"%";
    document.getElementById("stat-crit-count").textContent = criteria.length;
    document.getElementById("weight-progress-label").textContent = total+"%";
    document.getElementById("weight-progress-bar").style.width = Math.min(total,100)+"%";

    const badge = document.getElementById("stat-weight-badge");
    const statusText = document.getElementById("stat-weight-status");
    const warn = document.getElementById("warn-weight"), ok = document.getElementById("ok-weight");
    const btnCalc = document.getElementById("btn-calc");

    badge.className = "px-2.5 py-0.5 rounded-full text-xs font-bold ";
    if(total===100){
        badge.classList.add("bg-ocean-100","text-ocean-700","dark:bg-ocean-950/40","dark:text-ocean-400");
        statusText.innerHTML = `<span class="text-ocean-500"><i class="fa-solid fa-check-double"></i> Siap dihitung</span>`;
        btnCalc.disabled=false; warn.classList.add("hidden"); ok.classList.remove("hidden");
    } else {
        btnCalc.disabled=true; ok.classList.add("hidden"); warn.classList.remove("hidden");
        if(total>=90 && total<100){
            badge.classList.add("bg-amber-100","text-amber-700","dark:bg-amber-950/40","dark:text-amber-400");
            statusText.innerHTML = `<span class="text-amber-500">Sisa ${100-total}% lagi</span>`;
        } else {
            badge.classList.add("bg-rose-100","text-rose-700","dark:bg-rose-950/40","dark:text-rose-400");
            statusText.innerHTML = total>100 ? `<span class="text-rose-500">Kelebihan ${total-100}%!</span>` : `<span class="text-rose-500">Kurang ${100-total}% lagi</span>`;
        }
    }
}

document.getElementById("btn-reset-all").addEventListener("click", ()=>{
    alternatives = JSON.parse(JSON.stringify(DEFAULT_ALTERNATIVES));
    criteria = JSON.parse(JSON.stringify(DEFAULT_CRITERIA));
    criteriaCounter = DEFAULT_CRITERIA.length;
    results = null;
    renderAlternatives(); renderCriteria();
    document.getElementById("dash-results").classList.add("hidden","opacity-0","translate-y-4");
    document.getElementById("empty-hint").classList.remove("hidden");
    showToast("Seluruh data direset ke setelan awal.","info");
});

/* ============================================================
   ENGINE SAW
   ============================================================ */
function calculateSAW(){
    let bad=false, firstIdx=-1;
    alternatives.forEach((a,i)=>{ if(!a.name || a.name.trim()===""){ bad=true; if(firstIdx===-1) firstIdx=i; } });
    if(bad){
        showToast(`Nama layanan pada baris ke-${firstIdx+1} tidak boleh kosong!`,"error");
        const el = document.querySelector(`.alt-input[data-field="name"][data-index="${firstIdx}"]`);
        if(el){ el.focus(); el.classList.add("border-b-rose-500"); }
        switchTab("input");
        return;
    }
    const totalW = criteria.reduce((s,c)=>s+(c.weight||0),0);
    if(totalW!==100){ showToast(`Total bobot saat ini ${totalW}%. Harus tepat 100%!`,"error"); return; }

    document.getElementById("loading-veil").classList.remove("hidden");
    document.getElementById("loading-veil").classList.add("flex");
    setTimeout(()=>{
        document.getElementById("loading-veil").classList.add("hidden");
        document.getElementById("loading-veil").classList.remove("flex");
        runSAW();
        showToast("Perhitungan SAW berhasil diselesaikan!","success");
    }, 700);
}

function runSAW(){
    const minVals={}, maxVals={};
    criteria.forEach(c=>{ minVals[c.id]=Infinity; maxVals[c.id]=-Infinity; });
    alternatives.forEach(alt=>criteria.forEach(c=>{
        const v = Number(alt[c.id]||0);
        if(v<minVals[c.id]) minVals[c.id]=v;
        if(v>maxVals[c.id]) maxVals[c.id]=v;
    }));

    const normalized=[], preference=[];
    alternatives.forEach(alt=>{
        const nObj={id:alt.id,name:alt.name}, pObj={id:alt.id,name:alt.name};
        let total=0;
        criteria.forEach(c=>{
            const v = Number(alt[c.id]||0);
            const w = c.weight/100;
            let r = c.type==="benefit" ? (maxVals[c.id]===0?0:v/maxVals[c.id]) : (v===0?0:minVals[c.id]/v);
            nObj[c.id]=r;
            const cell = w*r;
            pObj[c.id]=cell;
            total+=cell;
        });
        nObj.total=total; pObj.total=total;
        normalized.push(nObj); preference.push(pObj);
    });

    const ranked = [...preference].sort((a,b)=>b.total-a.total);
    results = { matrix:alternatives, minVals, maxVals, normalized, preference, ranked };

    renderMatrixTable(); renderNormTable(); renderPrefTable(); renderRankTable();
    renderBarChart(); renderInsights(); renderConclusion(); renderDetailSteps(); populateCompareSelectors();

    document.getElementById("empty-hint").classList.add("hidden");
    const dashRes = document.getElementById("dash-results");
    dashRes.classList.remove("hidden");
    setTimeout(()=>dashRes.classList.remove("opacity-0","translate-y-4"),80);

    document.querySelectorAll(".notice-empty").forEach(n=>n.classList.add("hidden"));
    document.querySelectorAll(".tbl-wrap").forEach(t=>t.classList.remove("hidden"));
    const cmpPanel = document.getElementById("compare-panel");
    if(cmpPanel) cmpPanel.classList.remove("hidden");
    const detailSteps = document.getElementById("detail-steps");
    if(detailSteps) detailSteps.classList.remove("hidden");
}
document.getElementById("btn-calc").addEventListener("click", calculateSAW);

function formatScore(v,d=2){ return Number(v).toFixed(d); }

/* ---------- RENDER MATRIX ---------- */
function renderMatrixTable(){
    const head = document.getElementById("matrix-head");
    head.innerHTML = `<th class="py-3 px-5 w-16">Kode</th><th class="py-3 px-5">Layanan</th>`;
    criteria.forEach(c=>head.innerHTML += `<th class="py-3 px-5 text-right">${c.name}</th>`);
    const body = document.getElementById("matrix-body");
    body.innerHTML = "";
    results.matrix.forEach(alt=>{
        const cells = criteria.map(c=>`<td class="py-3.5 px-5 text-right font-medium">${alt[c.id]!==undefined?alt[c.id]:0}</td>`).join("");
        body.innerHTML += `<tr class="hover:bg-ocean-50/40 dark:hover:bg-ocean-900/20 transition-colors">
            <td class="py-3.5 px-5 font-mono text-xs font-semibold text-slate-500">${alt.id}</td>
            <td class="py-3.5 px-5 font-semibold text-slate-800 dark:text-slate-200">${alt.name}</td>
            ${cells}
        </tr>`;
    });
}

/* ---------- RENDER NORMALISASI ---------- */
function renderNormTable(){
    const head = document.getElementById("norm-head");
    head.innerHTML = `<th class="py-3 px-5 w-16">Kode</th><th class="py-3 px-5">Layanan</th>`;
    criteria.forEach((c,i)=>head.innerHTML += `<th class="py-3 px-5 text-right">${c.name} (R${i+1})</th>`);
    const body = document.getElementById("norm-body");
    body.innerHTML = "";
    const colMin={}, colMax={};
    criteria.forEach(c=>{ colMin[c.id]=1; colMax[c.id]=0; });
    results.normalized.forEach(r=>criteria.forEach(c=>{ if(r[c.id]<colMin[c.id])colMin[c.id]=r[c.id]; if(r[c.id]>colMax[c.id])colMax[c.id]=r[c.id]; }));
    results.normalized.forEach(row=>{
        let cells = `<td class="py-3 px-5 font-mono text-xs font-semibold text-slate-500">${row.id}</td><td class="py-3 px-5 font-semibold text-slate-800 dark:text-slate-200">${row.name}</td>`;
        criteria.forEach(c=>{
            const v = row[c.id];
            let cls = "py-3 px-5 text-right font-medium";
            if(v===colMax[c.id]) cls += " bg-ocean-50 text-ocean-700 dark:bg-ocean-950/30 dark:text-ocean-400 font-bold";
            else if(v===colMin[c.id]) cls += " bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 font-semibold";
            else cls += " text-slate-700 dark:text-slate-300";
            cells += `<td class="${cls}">${formatScore(v,4)}</td>`;
        });
        body.innerHTML += `<tr class="hover:bg-ocean-50/40 dark:hover:bg-ocean-900/20 transition-colors">${cells}</tr>`;
    });
}

/* ---------- RENDER PREFERENSI ---------- */
function renderPrefTable(){
    const head = document.getElementById("pref-head");
    head.innerHTML = `<th class="py-3 px-5 w-16">Kode</th><th class="py-3 px-5">Layanan</th>`;
    criteria.forEach(c=>head.innerHTML += `<th class="py-3 px-5 text-right">${c.name}</th>`);
    head.innerHTML += `<th class="py-3 px-5 text-right bg-ocean-700">Total (Vᵢ)</th>`;
    const body = document.getElementById("pref-body");
    body.innerHTML = "";
    results.preference.forEach(row=>{
        const cells = criteria.map(c=>`<td class="py-3 px-5 text-right text-slate-500">${formatScore(row[c.id],4)}</td>`).join("");
        body.innerHTML += `<tr class="hover:bg-ocean-50/40 dark:hover:bg-ocean-900/20 transition-colors">
            <td class="py-3 px-5 font-mono text-xs font-semibold text-slate-500">${row.id}</td>
            <td class="py-3 px-5 font-semibold text-slate-800 dark:text-slate-200">${row.name}</td>
            ${cells}
            <td class="py-3 px-5 text-right font-bold text-ocean-600 dark:text-ocean-400 bg-ocean-50/40 dark:bg-ocean-900/30">${formatScore(row.total,4)}</td>
        </tr>`;
    });
}

/* ---------- RENDER RANKING ---------- */
function renderRankTable(){
    const body = document.getElementById("rank-body");
    body.innerHTML = "";
    results.ranked.forEach((row, i)=>{
        const rank = i+1;
        let badge, rowBg;
        if(rank===1){ badge=`<span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-ocean-600 text-white font-bold text-sm shadow-sm">1</span>`; rowBg="bg-ocean-50/60 hover:bg-ocean-50 dark:bg-ocean-950/20"; }
        else if(rank===2){ badge=`<span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm">2</span>`; rowBg="hover:bg-slate-50 dark:hover:bg-slate-800/20"; }
        else if(rank===3){ badge=`<span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm">3</span>`; rowBg="hover:bg-slate-50 dark:hover:bg-slate-800/20"; }
        else { badge=`<span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold text-sm">${rank}</span>`; rowBg="hover:bg-slate-50/50 dark:hover:bg-slate-800/10"; }
        body.innerHTML += `<tr class="${rowBg} transition-colors">
            <td class="py-3 px-5 text-center font-bold font-sora">${badge}</td>
            <td class="py-3 px-5 font-mono text-xs font-semibold text-slate-500">${row.id}</td>
            <td class="py-3 px-5 font-semibold text-slate-800 dark:text-slate-200">${row.name}</td>
            <td class="py-3 px-5 text-right font-bold text-slate-800 dark:text-white">${formatScore(row.total,4)}</td>
        </tr>`;
    });
}

/* ---------- BAR CHART (Chart.js) ---------- */
function renderBarChart(){
    const ctx = document.getElementById("bar-chart");
    if(!ctx) return;
    const isDark = document.documentElement.classList.contains("dark");
    const labels = results.ranked.map(r=>r.name);
    const data = results.ranked.map(r=>r.total);
    if(barChart) barChart.destroy();
    barChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: data.map((_,i)=> i===0 ? "#0f66e6" : "#82c3ff"),
                borderRadius: 8,
                maxBarThickness: 34,
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            plugins: { legend:{display:false}, tooltip:{callbacks:{label:(c)=>`Vᵢ = ${c.parsed.x.toFixed(4)}`}} },
            scales: {
                x: { beginAtZero:true, grid:{color: isDark ? "#0d3a6f" : "#eaf2fd"}, ticks:{color: isDark ? "#9fc3ee" : "#64748b", font:{size:10}} },
                y: { grid:{display:false}, ticks:{color: isDark ? "#cfe4ff" : "#334155", font:{size:11, weight:"600"}} }
            }
        }
    });
}

/* ---------- INSIGHT CARDS ---------- */
function renderInsights(){
    const wrap = document.getElementById("insight-cards");
    const best = results.ranked[0], second = results.ranked[1], worst = results.ranked[results.ranked.length-1];
    const gap = (best.total-second.total).toFixed(4);
    const gapPct = second.total ? ((best.total-second.total)/second.total*100).toFixed(1) : "0";
    const cards = [
        { icon:"fa-trophy", color:"text-amber-500 bg-amber-50 dark:bg-amber-950/30", title:"Terbaik", text:`<strong>${best.name}</strong> unggul dengan nilai preferensi <strong>${formatScore(best.total,4)}</strong>` },
        { icon:"fa-arrow-trend-up", color:"text-ocean-600 dark:text-ocean-400 bg-ocean-50 dark:bg-ocean-950/30", title:"Selisih Peringkat 1 &amp; 2", text:`Unggul <strong>${gap}</strong> poin (<strong>${gapPct}%</strong>) atas ${second.name}` },
        { icon:"fa-layer-group", color:"text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/30", title:"Rentang Nilai", text:`Dari <strong>${formatScore(worst.total,4)}</strong> hingga <strong>${formatScore(best.total,4)}</strong> di antara ${results.ranked.length} layanan` },
    ];
    wrap.innerHTML = cards.map(c=>`
        <div class="bg-white dark:bg-[#0d2a52] rounded-2xl border border-ocean-100 dark:border-ocean-900 shadow-sm p-5 flex items-start gap-3">
            <div class="w-9 h-9 rounded-xl ${c.color} flex items-center justify-center shrink-0"><i class="fa-solid ${c.icon} text-sm"></i></div>
            <div><div class="text-[11px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-0.5">${c.title}</div><p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${c.text}</p></div>
        </div>`).join("");
}

/* ---------- CONCLUSION ---------- */
function renderConclusion(){
    const best = results.ranked[0];
    const orig = results.matrix.find(x=>x.id===best.id);
    let strong = [];
    criteria.forEach(c=>{
        const vals = results.matrix.map(x=>Number(x[c.id]||0));
        if(c.type==="cost" && Number(orig[c.id])===Math.min(...vals)) strong.push(`${c.name.toLowerCase()} paling hemat (skor ${orig[c.id]})`);
        else if(c.type==="benefit" && Number(orig[c.id])===Math.max(...vals)) strong.push(`${c.name.toLowerCase()} paling unggul (skor ${orig[c.id]})`);
    });
    const strongText = strong.length ? `Layanan ini direkomendasikan karena <strong>${strong.join(', dan ')}</strong> dibanding alternatif lain.` : `Layanan ini terpilih karena memiliki keseimbangan nilai terbaik di seluruh kriteria sesuai bobot yang ditentukan.`;
    const badges = criteria.map(c=>`<span class="text-xs font-semibold px-2 py-0.5 rounded bg-white/15 text-white border border-white/20">${c.name}: ${orig[c.id]}</span>`).join("");
    document.getElementById("conclusion-body").innerHTML = `
        <p class="text-base text-white/95">Berdasarkan metode <strong>Simple Additive Weighting (SAW)</strong>, layanan cloud storage terbaik untuk kebutuhan akademik adalah
        <span class="inline-block px-2.5 py-0.5 rounded-lg bg-white/20 text-white font-extrabold text-base font-sora border border-white/25">${best.name} (${best.id})</span>
        dengan nilai preferensi tertinggi sebesar <span class="font-extrabold text-white">${formatScore(best.total,4)}</span>.</p>
        <p class="mt-2 text-sm text-ocean-100/90">${strongText}</p>
        <div class="mt-4 pt-3 border-t border-white/15 flex flex-wrap gap-2">${badges}</div>`;
}

/* ---------- COMPARE FEATURE (RADAR) ---------- */
function populateCompareSelectors(){
    const a = document.getElementById("cmp-a"), b = document.getElementById("cmp-b");
    const opts = results.matrix.map(alt=>`<option value="${alt.id}">${alt.name}</option>`).join("");
    a.innerHTML = opts; b.innerHTML = opts;
    if(results.matrix.length>1){ a.selectedIndex=0; b.selectedIndex=1; }
    a.onchange = renderRadar; b.onchange = renderRadar;
}
function renderRadar(){
    if(!results) return;
    const aId = document.getElementById("cmp-a")?.value, bId = document.getElementById("cmp-b")?.value;
    if(!aId || !bId) return;
    const normA = results.normalized.find(r=>r.id===aId);
    const normB = results.normalized.find(r=>r.id===bId);
    const origA = results.matrix.find(r=>r.id===aId);
    const origB = results.matrix.find(r=>r.id===bId);
    if(!normA || !normB) return;

    const labels = criteria.map(c=>c.name);
    const dataA = criteria.map(c=>+(normA[c.id]*100).toFixed(1));
    const dataB = criteria.map(c=>+(normB[c.id]*100).toFixed(1));

    const ctx = document.getElementById("radar-chart");
    const isDark = document.documentElement.classList.contains("dark");
    if(radarChart) radarChart.destroy();
    radarChart = new Chart(ctx, {
        type: "radar",
        data: {
            labels,
            datasets: [
                { label: origA.name, data: dataA, backgroundColor:"rgba(15,102,230,.22)", borderColor:"#0f66e6", pointBackgroundColor:"#0f66e6", borderWidth:2 },
                { label: origB.name, data: dataB, backgroundColor:"rgba(124,77,255,.20)", borderColor:"#7c4dff", pointBackgroundColor:"#7c4dff", borderWidth:2 },
            ]
        },
        options: {
            responsive:true,
            plugins:{ legend:{position:"bottom", labels:{color: isDark?"#cfe4ff":"#334155", font:{size:11,weight:"600"}}} },
            scales:{ r:{
                angleLines:{color:isDark?"#0d3a6f":"#e2eefe"},
                grid:{color:isDark?"#0d3a6f":"#e2eefe"},
                pointLabels:{color:isDark?"#cfe4ff":"#334155", font:{size:10,weight:"600"}},
                ticks:{display:false, backdropColor:"transparent"},
                suggestedMin:0, suggestedMax:100
            }}
        }
    });

    const cmpSummary = document.getElementById("cmp-summary");
    let wins=0, loses=0;
    const rows = criteria.map((c,i)=>{
        const va=dataA[i], vb=dataB[i];
        let icon, color;
        if(va>vb){ icon="fa-arrow-left"; color="text-ocean-600 dark:text-ocean-400"; wins++; }
        else if(vb>va){ icon="fa-arrow-right"; color="text-violet-600 dark:text-violet-400"; loses++; }
        else { icon="fa-equals"; color="text-slate-400"; }
        return `<div class="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-ocean-900/50 last:border-0">
            <span class="font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[45%]">${c.name}</span>
            <span class="font-mono ${color}"><i class="fa-solid ${icon} mr-1"></i>${va.toFixed(0)}% vs ${vb.toFixed(0)}%</span>
        </div>`;
    }).join("");
    const leaderA = wins>=loses;
    cmpSummary.innerHTML = `
        <div class="bg-white dark:bg-[#0d2a52] rounded-2xl border border-ocean-100 dark:border-ocean-900 shadow-sm p-5">
            <div class="flex items-center gap-2 mb-3">
                <div class="w-8 h-8 rounded-lg ${leaderA?'bg-ocean-100 dark:bg-ocean-900/50 text-ocean-600 dark:text-ocean-400':'bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400'} flex items-center justify-center"><i class="fa-solid fa-crown text-xs"></i></div>
                <div><div class="text-xs font-bold text-slate-800 dark:text-white">${leaderA?origA.name:origB.name} unggul di kriteria yang dibobot tinggi</div><div class="text-[10px] text-slate-400">Perbandingan skor ternormalisasi (0-100%)</div></div>
            </div>
            <div class="space-y-0.5">${rows}</div>
        </div>
        <div class="grid grid-cols-2 gap-3">
            <div class="bg-ocean-50 dark:bg-ocean-950/30 rounded-xl p-3 text-center"><div class="text-[10px] font-bold uppercase text-ocean-500">Nilai Vᵢ ${origA.name}</div><div class="font-mono font-bold text-ocean-700 dark:text-ocean-300">${formatScore(normA.total,4)}</div></div>
            <div class="bg-violet-50 dark:bg-violet-950/30 rounded-xl p-3 text-center"><div class="text-[10px] font-bold uppercase text-violet-500">Nilai Vᵢ ${origB.name}</div><div class="font-mono font-bold text-violet-700 dark:text-violet-300">${formatScore(normB.total,4)}</div></div>
        </div>`;
}

/* ---------- DETAIL STEPS ---------- */
function makeStep(num, icon, title, subtitle, contentHtml){
    const wrap = document.createElement("div");
    wrap.className = "relative pl-14 pb-10";
    wrap.innerHTML = `
        <div class="absolute left-5 top-10 bottom-0 w-0.5 bg-ocean-100 dark:bg-ocean-900"></div>
        <div class="absolute left-0 top-0 w-10 h-10 rounded-full bg-ocean-600 text-white flex items-center justify-center shadow-md shrink-0 z-10"><i class="fa-solid ${icon} text-sm"></i></div>
        <div class="mb-4 pt-1.5">
            <div class="inline-block text-[10px] font-bold uppercase tracking-widest text-ocean-500 mb-0.5">Langkah ${num}</div>
            <h4 class="font-sora font-bold text-base text-slate-800 dark:text-white leading-tight">${title}</h4>
            <p class="text-xs text-slate-400 dark:text-slate-500 mt-0.5">${subtitle}</p>
        </div>
        <div>${contentHtml}</div>`;
    return wrap;
}
function renderDetailSteps(){
    const container = document.getElementById("detail-steps");
    container.innerHTML = "";

    // Step 1: Min/Max
    let rows1 = criteria.map(c=>{
        const badge = c.type==="benefit"
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-ocean-100 dark:bg-ocean-950/40 text-ocean-700 dark:text-ocean-400">Benefit</span>`
            : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">Cost</span>`;
        const used = c.type==="benefit" ? `<strong class="text-ocean-700 dark:text-ocean-300">${results.maxVals[c.id]}</strong> (Maks)` : `<strong class="text-ocean-700 dark:text-ocean-300">${results.minVals[c.id]}</strong> (Min)`;
        return `<tr><td class="py-2.5 px-4 font-bold text-xs text-ocean-600 dark:text-ocean-400">${c.id.toUpperCase()}</td>
            <td class="py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-200">${c.name}</td>
            <td class="py-2.5 px-4 text-center">${badge}</td>
            <td class="py-2.5 px-4 text-right font-mono text-sm text-slate-500">${results.minVals[c.id]}</td>
            <td class="py-2.5 px-4 text-right font-mono text-sm text-slate-500">${results.maxVals[c.id]}</td>
            <td class="py-2.5 px-4 text-right text-sm">${used}</td></tr>`;
    }).join("");
    const step1 = `<div class="bg-white dark:bg-[#0d2a52] rounded-2xl border border-ocean-100 dark:border-ocean-900 shadow-sm overflow-hidden overflow-x-auto">
        <table class="w-full text-left border-collapse min-w-[560px]">
            <thead><tr class="bg-ocean-50 dark:bg-ocean-950/40 text-[10px] font-bold uppercase tracking-widest text-ocean-700 dark:text-ocean-400 border-b border-ocean-100 dark:border-ocean-900">
                <th class="py-3 px-4">#</th><th class="py-3 px-4">Kriteria</th><th class="py-3 px-4 text-center">Jenis</th><th class="py-3 px-4 text-right">Min</th><th class="py-3 px-4 text-right">Maks</th><th class="py-3 px-4 text-right">Nilai Digunakan</th>
            </tr></thead><tbody class="divide-y divide-ocean-50 dark:divide-ocean-900/40 text-sm">${rows1}</tbody>
        </table></div>`;
    container.appendChild(makeStep(1,"fa-table-list","Nilai Minimum &amp; Maksimum Tiap Kriteria","Dipakai sebagai pembagi dalam rumus normalisasi SAW", step1));

    // Step 2: Normalisasi per alternatif (accordion)
    const accWrap = document.createElement("div");
    accWrap.className = "space-y-2";
    results.normalized.forEach((row, idx)=>{
        const orig = results.matrix.find(x=>x.id===row.id);
        const accId = `acc-${row.id}`;
        const cards = criteria.map(c=>{
            const isB = c.type==="benefit";
            const resVal = (row[c.id]||0).toFixed(4);
            const formula = isB ? `${orig[c.id]} / ${results.maxVals[c.id]}` : `${results.minVals[c.id]} / ${orig[c.id]}`;
            return `<div class="flex items-center gap-3 p-3 rounded-xl bg-ocean-50/60 dark:bg-ocean-950/30 border border-ocean-100 dark:border-ocean-900">
                <div class="shrink-0 w-10 text-center"><span class="text-[10px] font-bold text-ocean-600 dark:text-ocean-400 block">${c.id.toUpperCase()}</span><span class="text-[9px] ${isB?'text-ocean-600 dark:text-ocean-400':'text-rose-500 dark:text-rose-400'} font-semibold">${isB?'Benefit':'Cost'}</span></div>
                <div class="flex-grow"><div class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">${c.name}</div>
                <div class="flex items-center flex-wrap gap-1.5 font-mono text-sm"><span class="text-slate-700 dark:text-slate-300">${formula}</span><span class="text-slate-400">=</span><span class="font-bold text-ocean-700 dark:text-ocean-300 bg-white dark:bg-ocean-900/60 px-2 py-0.5 rounded-lg border border-ocean-200 dark:border-ocean-800">${resVal}</span></div></div></div>`;
        }).join("");
        const item = document.createElement("div");
        item.className = "bg-white dark:bg-[#0d2a52] rounded-xl border border-ocean-100 dark:border-ocean-900 shadow-sm overflow-hidden";
        item.innerHTML = `<button data-acc="${accId}" class="acc-btn w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-ocean-50/50 dark:hover:bg-ocean-950/20 transition-colors">
            <div class="flex items-center gap-3"><span class="w-8 h-8 rounded-full bg-ocean-600 text-white text-xs font-bold flex items-center justify-center shrink-0">${row.id}</span>
            <span class="font-semibold text-sm text-slate-800 dark:text-white">${row.name}</span></div>
            <i class="fa-solid fa-chevron-down text-slate-400 transition-transform duration-300 ${idx===0?'rotate-180':''}"></i></button>
            <div id="${accId}" class="overflow-hidden transition-all duration-400 ease-in-out" style="max-height:${idx===0?'1000px':'0'}"><div class="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-2">${cards}</div></div>`;
        accWrap.appendChild(item);
    });
    const step2Wrap = document.createElement("div"); step2Wrap.appendChild(accWrap);
    container.appendChild(makeStep(2,"fa-calculator","Normalisasi Matriks (R)","Setiap nilai atribut dinormalisasi ke skala 0–1 sesuai rumus Benefit / Cost", step2Wrap.innerHTML));
    container.querySelectorAll(".acc-btn").forEach(btn=>btn.addEventListener("click", ()=>{
        const id = btn.dataset.acc, content = document.getElementById(id), icon = btn.querySelector("i");
        const open = content.style.maxHeight && content.style.maxHeight!=="0px";
        if(open){ content.style.maxHeight="0"; icon.style.transform="rotate(0deg)"; }
        else { content.style.maxHeight = content.scrollHeight+500+"px"; icon.style.transform="rotate(180deg)"; }
    }));

    // Step 3: Preferensi
    const prefCards = results.preference.map(pref=>{
        const norm = results.normalized.find(x=>x.id===pref.id);
        const blocks = criteria.map(c=>{
            const w=(c.weight/100).toFixed(2), r=(norm[c.id]||0).toFixed(4), v=(pref[c.id]||0).toFixed(4);
            return `<div class="flex flex-col items-center gap-1 text-center min-w-[80px]"><div class="text-[10px] font-bold text-slate-400 uppercase">${c.id.toUpperCase()}</div>
                <div class="bg-ocean-50 dark:bg-ocean-950/40 rounded-xl px-3 py-2 border border-ocean-100 dark:border-ocean-900 font-mono text-xs"><span class="text-ocean-700 dark:text-ocean-300 font-bold">${w}</span><span class="text-slate-400 mx-0.5">&times;</span><span class="text-slate-700 dark:text-slate-300">${r}</span></div>
                <div class="text-[10px] text-slate-400">=</div><div class="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">${v}</div></div>`;
        });
        const withPlus=[]; blocks.forEach((b,i)=>{ withPlus.push(b); if(i<blocks.length-1) withPlus.push(`<div class="text-xl font-light text-slate-300 dark:text-slate-700 self-center pb-2">+</div>`); });
        return `<div class="bg-white dark:bg-[#0d2a52] rounded-2xl border border-ocean-100 dark:border-ocean-900 shadow-sm p-5">
            <div class="flex items-center gap-3 mb-4"><span class="w-8 h-8 rounded-full bg-ocean-600 text-white text-xs font-bold flex items-center justify-center shrink-0">${pref.id}</span><span class="font-sora font-bold text-sm text-slate-800 dark:text-white">${pref.name}</span></div>
            <div class="overflow-x-auto pb-2"><div class="flex items-start gap-2 min-w-max">${withPlus.join("")}
                <div class="text-xl font-light text-slate-300 dark:text-slate-700 self-center pb-2">=</div>
                <div class="flex flex-col items-center justify-center min-w-[80px]"><div class="text-[10px] font-bold uppercase text-ocean-600 dark:text-ocean-400 mb-1">Vᵢ</div><div class="bg-ocean-600 text-white rounded-xl px-4 py-2.5 font-mono font-bold text-base shadow-md">${pref.total.toFixed(4)}</div></div>
            </div></div></div>`;
    }).join("");
    container.appendChild(makeStep(3,"fa-sigma","Perhitungan Nilai Preferensi (Vᵢ)","Vᵢ = &Sigma; (wⱼ &times; rᵢⱼ) — jumlah hasil kali bobot &times; normalisasi tiap kriteria", prefCards));

    // Step 4: Ranking timeline
    const medals = [
        {icon:"fa-trophy", color:"bg-amber-400", text:"text-amber-900", ring:"ring-amber-300"},
        {icon:"fa-medal", color:"bg-slate-300", text:"text-slate-700", ring:"ring-slate-200"},
        {icon:"fa-award", color:"bg-orange-300", text:"text-orange-900", ring:"ring-orange-200"},
    ];
    const items = results.ranked.map((row,idx)=>{
        const rank=idx+1, medal=medals[idx], top = rank<=3;
        const pct = (row.total/results.ranked[0].total*100).toFixed(1);
        const medalHtml = top
            ? `<div class="w-11 h-11 rounded-full ${medal.color} ring-4 ${medal.ring} flex items-center justify-center shadow-md shrink-0"><i class="fa-solid ${medal.icon} ${medal.text} text-lg"></i></div>`
            : `<div class="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 ring-2 ring-slate-200 dark:ring-slate-700 flex items-center justify-center shadow-sm shrink-0"><span class="font-bold text-slate-500 dark:text-slate-400 text-sm">${rank}</span></div>`;
        const border = rank===1 ? "border-ocean-300 dark:border-ocean-700 bg-ocean-50/60 dark:bg-ocean-950/30" : "border-ocean-100 dark:border-ocean-900 bg-white dark:bg-[#0d2a52]";
        return `<div class="flex items-start gap-4"><div>${medalHtml}</div>
            <div class="flex-grow rounded-2xl border ${border} shadow-sm p-4">
                <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <div><span class="font-mono text-[10px] font-bold text-ocean-500 dark:text-ocean-400">${row.id}</span><h5 class="font-sora font-bold text-sm text-slate-800 dark:text-white">${row.name}</h5></div>
                    <div class="text-right"><div class="text-[10px] text-slate-400">Nilai Preferensi</div><div class="font-mono font-bold text-ocean-700 dark:text-ocean-300 text-lg leading-tight">${row.total.toFixed(4)}</div></div>
                </div>
                <div class="h-1.5 w-full bg-slate-100 dark:bg-ocean-900/40 rounded-full overflow-hidden"><div class="h-full ocean-bar rounded-full transition-all duration-700" style="width:${pct}%"></div></div>
                <div class="mt-1 text-right text-[10px] text-slate-400">${pct}% dari nilai tertinggi</div>
            </div></div>`;
    }).join("");
    container.appendChild(makeStep(4,"fa-ranking-star","Perangkingan Akhir","Layanan diurutkan dari nilai preferensi (Vᵢ) tertinggi ke terendah", `<div class="space-y-4">${items}</div>`));
}

/* ---------- COPY RINGKASAN (FITUR BARU) ---------- */
document.getElementById("btn-copy-summary").addEventListener("click", ()=>{
    if(!results){ showToast("Hitung SAW terlebih dahulu.","error"); return; }
    const best = results.ranked[0];
    let text = `Ringkasan SPK Pemilihan Cloud Storage (Metode SAW)\n`;
    text += `Layanan direkomendasikan: ${best.name} (Vᵢ = ${best.total.toFixed(4)})\n\nPeringkat lengkap:\n`;
    results.ranked.forEach((r,i)=>{ text += `${i+1}. ${r.name} — ${r.total.toFixed(4)}\n`; });
    navigator.clipboard.writeText(text).then(()=>{
        showToast("Ringkasan hasil disalin ke clipboard!","success");
    }).catch(()=>{
        showToast("Gagal menyalin, coba lagi.","error");
    });
});

/* ---------- PRINT / PDF ---------- */
document.getElementById("btn-print").addEventListener("click", ()=>{
    if(!results){ showToast("Hitung SAW terlebih dahulu sebelum mencetak.","error"); return; }
    switchTab("dashboard");
    setTimeout(()=>window.print(), 200);
});

/* ---------- INIT ---------- */
window.addEventListener("DOMContentLoaded", ()=>{
    initTheme();
    renderAlternatives();
    renderCriteria();
});