// Blood Connect app. Data is saved in this browser with localStorage.

const STORAGE_KEY = "bloodConnectDataV2";
const PASS_POINTS = 50;
const ADMIN_DEMO_PIN = "1234"; // Demo only. Never use a hard-coded PIN in a real website.

function getData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return {
      donors: Array.isArray(saved?.donors) ? saved.donors : [],
      seekers: Array.isArray(saved?.seekers) ? saved.seekers : [],
      requests: Array.isArray(saved?.requests) ? saved.requests : []
    };
  } catch {
    return { donors: [], seekers: [], requests: [] };
  }
}
function saveData(data) { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function makeId(prefix) { return `${prefix}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`; }
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function dateLabel(value) {
  if (!value) return "Not recorded";
  const d = new Date(value + (value.length === 10 ? "T00:00:00" : ""));
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[ch]));
}
function showMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.remove("hidden", "error");
  if (isError) element.classList.add("error");
}
function setDateLimits() {
  document.querySelectorAll('input[type="date"][data-no-future="true"]').forEach(input => input.max = today());
}
function setupCommon() {
  setDateLimits();

  // Reject required fields containing only spaces.
  document.querySelectorAll('input[required]:not([type="number"]):not([type="date"]):not([type="hidden"]), textarea[required]').forEach(field => {
    const checkText = () => field.setCustomValidity(
      field.value.trim() ? "" : "This field is required. Please enter a value."
    );
    field.addEventListener("input", checkText);
    field.addEventListener("blur", checkText);
  });

  // Browser validates required, phone patterns, IDs, number ranges and dates.
  document.querySelectorAll("form").forEach(form => {
    form.addEventListener("submit", event => {
      if (!form.checkValidity()) {
        event.preventDefault();
        form.reportValidity();
      }
    });
  });
}

// DONOR REGISTRATION
function setupDonorForm() {
  const form = document.getElementById("donorRegistration");
  if (!form) return;
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = getData();
    const phone = form.elements.phone.value.trim();
    if (data.donors.some(d => d.phone === phone)) {
      showMessage(document.getElementById("donorMessage"), "This phone number is already registered as a donor.", true);
      return;
    }
    const donor = {
      id: makeId("DONOR"), name: form.elements.name.value.trim(), age: Number(form.elements.age.value),
      phone, blood: form.elements.blood.value, area: form.elements.area.value.trim(),
      type: form.elements.type.value, available: form.elements.available.value,
      lastDonation: form.elements.lastDonation.value || "", points: 0, passesClaimed: 0,
      donations: [], passClaims: [], createdAt: new Date().toISOString()
    };
    data.donors.push(donor);
    saveData(data);
    document.getElementById("donorSuccess").innerHTML = `Registration complete, ${esc(donor.name)}!<br>Your Donor ID is <strong>${esc(donor.id)}</strong>.<br><span class="muted">Save this ID. You will need it to view your dashboard.</span>`;
    document.getElementById("donorSuccess").classList.remove("hidden");
    form.reset();
  });
}

// SEEKER REGISTRATION
function setupSeekerForm() {
  const form = document.getElementById("seekerRegistration");
  if (!form) return;
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = getData();
    const phone = form.elements.phone.value.trim();
    if (data.seekers.some(s => s.phone === phone)) {
      showMessage(document.getElementById("seekerMessage"), "This phone number is already registered as a seeker.", true);
      return;
    }
    const seeker = {
      id: makeId("SEEKER"), name: form.elements.name.value.trim(), phone,
      blood: form.elements.blood.value, units: Number(form.elements.units.value),
      area: form.elements.area.value.trim(), hospital: form.elements.hospital.value.trim(),
      urgency: form.elements.urgency.value, condition: form.elements.condition.value.trim(),
      createdAt: new Date().toISOString()
    };
    data.seekers.push(seeker);
    saveData(data);
    document.getElementById("seekerSuccess").innerHTML = `Registration complete, ${esc(seeker.name)}!<br>Your Seeker ID is <strong>${esc(seeker.id)}</strong>.<br><span class="muted">Save this ID to send requests and track your complete registration record.</span><br><a class="btn btn-secondary" style="margin-top:12px" href="requests.html?id=${encodeURIComponent(seeker.id)}">Track my record</a>`;
    document.getElementById("seekerSuccess").classList.remove("hidden");
    form.reset();
  });
}

// DASHBOARD: points and history are read from approved donations and pass claim records.
function setupDashboard() {
  const form = document.getElementById("dashboardForm");
  if (!form) return;
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const id = form.elements.registeredId.value.trim();
    const data = getData();
    const donor = data.donors.find(d => d.id === id);
    const seeker = data.seekers.find(s => s.id === id);
    const output = document.getElementById("dashboardOutput");
    output.classList.remove("hidden");
    if (donor) renderDonorDashboard(donor, output);
    else if (seeker) renderSeekerDashboard(seeker, data, output);
    else output.innerHTML = '<div class="alert error">No account found for that ID. Please check the ID and try again.</div>';
  });
}
function renderDonorDashboard(donor, output) {
  const data = getData();
  const donations = donor.donations || [];
  const claims = donor.passClaims || [];
  const points = donations.reduce((sum, item) => sum + Number(item.points || 0), 0);
  const availablePasses = Math.max(0, Math.floor(points / PASS_POINTS) - claims.length);
  const latestClaim = claims.length ? dateLabel(claims[claims.length - 1].claimedAt) : "Not claimed yet";
  output.innerHTML = `
    <div class="card">
      <div class="eyebrow">DONOR ACCOUNT</div><h2>Hello, ${esc(donor.name)}</h2>
      <p><b>Donor ID:</b> ${esc(donor.id)} &nbsp; <b>Blood group:</b> ${esc(donor.blood)}</p>
      <p><b>Category:</b> ${esc(donor.type)} donor &nbsp; <b>Availability:</b> ${esc(donor.available)}</p>
      <p><b>Location:</b> ${esc(donor.area)} &nbsp; <b>Last donation:</b> ${dateLabel(donor.lastDonation)}</p>
      <div class="stats">
        <div class="stat"><strong>${points}</strong><span>Total earned points</span></div>
        <div class="stat"><strong>${points % PASS_POINTS}</strong><span>Points toward next pass</span></div>
        <div class="stat"><strong>${availablePasses}</strong><span>Passes ready to claim</span></div>
        <div class="stat"><strong>${claims.length}</strong><span>Passes claimed</span></div>
      </div>
      <p><b>Latest pass claim:</b> ${latestClaim}</p>
      <div class="actions" style="margin-top:16px">
        <button class="btn" type="button" data-claim-pass="${esc(donor.id)}" ${availablePasses < 1 ? "disabled" : ""}>Claim a pass</button>
        ${claims.length ? `<button class="btn btn-secondary" type="button" data-download-pass="${esc(donor.id)}">Download latest pass</button>` : ""}
      </div>
      <div id="dashboardActionMessage" class="alert hidden"></div>
    </div>
    <div class="card" style="margin-top:18px">
      <h3>Verified donation history</h3>
      ${donations.length ? `<div class="data-table-wrap"><table><thead><tr><th>Date approved</th><th>Request ID</th><th>Donation type</th><th>Points added</th></tr></thead><tbody>${donations.map(item => `<tr><td>${dateLabel(item.approvedAt)}</td><td>${esc(item.requestId)}</td><td>${esc(item.donorType)}</td><td>+${Number(item.points)}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">No approved donations recorded yet. Points appear here after an admin verifies a donation.</div>'}
    </div>
    <div class="card" style="margin-top:18px">
      <h3>Pass claim history</h3>
      ${claims.length ? `<div class="data-table-wrap"><table><thead><tr><th>Claim date</th><th>Pass number</th><th>Referral code</th><th>Points used</th></tr></thead><tbody>${claims.map(item => `<tr><td>${dateLabel(item.claimedAt)}</td><td>${Number(item.passNumber)}</td><td>${esc(item.referralCode)}</td><td>${PASS_POINTS}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">You have not claimed a pass yet.</div>'}
    </div>`;
  output.querySelector("[data-claim-pass]")?.addEventListener("click", () => claimPass(donor.id));
  output.querySelector("[data-download-pass]")?.addEventListener("click", () => downloadLatestPass(donor.id));
}
function renderSeekerDashboard(seeker, data, output) {
  const myRequests = data.requests.filter(r => r.seekerId === seeker.id);
  output.innerHTML = `<div class="card"><div class="eyebrow">SEEKER ACCOUNT</div><h2>Hello, ${esc(seeker.name)}</h2><p><b>Seeker ID:</b> ${esc(seeker.id)}</p><p><b>Required blood:</b> ${esc(seeker.blood)} &nbsp; <b>Units:</b> ${Number(seeker.units)}</p><p><b>Area:</b> ${esc(seeker.area)} &nbsp; <b>Hospital:</b> ${esc(seeker.hospital)}</p><p><b>Urgency:</b> ${esc(seeker.urgency)}</p><h3 style="margin-top:20px">Your blood requests</h3>${myRequests.length ? myRequests.map(r => `<div class="alert"><b>${esc(r.id)}</b> — <span class="status ${r.status.toLowerCase()}">${esc(r.status)}</span><br>Submitted: ${dateLabel(r.createdAt.slice(0,10))}${r.status === "Accepted" ? `<br>Donor contact: ${esc(data.donors.find(d => d.id === r.donorId)?.phone || "Not available")}` : ""}</div>`).join("") : '<div class="empty">You have not sent any requests yet.</div>'}</div>`;
}
function claimPass(donorId) {
  const data = getData();
  const donor = data.donors.find(d => d.id === donorId);
  if (!donor) return;
  donor.donations ||= []; donor.passClaims ||= [];
  const points = donor.donations.reduce((sum, item) => sum + Number(item.points || 0), 0);
  if (Math.floor(points / PASS_POINTS) - donor.passClaims.length < 1) {
    alert(`You need ${PASS_POINTS} unclaimed points to claim a pass.`); return;
  }
  const passNumber = donor.passClaims.length + 1;
  donor.passClaims.push({ passNumber, claimedAt: today(), referralCode: `BC-${donor.id}-${passNumber}`, pointsUsed: PASS_POINTS });
  saveData(data);
  const output = document.getElementById("dashboardOutput");
  renderDonorDashboard(donor, output);
  showMessage(document.getElementById("dashboardActionMessage"), "Pass claimed successfully. Your claim date and referral code have been saved.");
}
function downloadLatestPass(donorId) {
  const data = getData();
  const donor = data.donors.find(d => d.id === donorId);
  const claim = donor?.passClaims?.[donor.passClaims.length - 1];
  if (!donor || !claim) return;
  const content = `BLOOD CONNECT — LIFE-SAVER PASS\nDonor: ${donor.name}\nDonor ID: ${donor.id}\nBlood group: ${donor.blood}\nClaim date: ${claim.claimedAt}\nReferral code: ${claim.referralCode}\n\nDEMO ONLY: This pass does not guarantee blood availability or create entitlement to blood. It is not an official pass issued by a blood bank, Red Cross or any other organization.\n`;
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  const link = document.createElement("a"); link.href = url; link.download = `BloodConnect-${claim.referralCode}.txt`; link.click(); URL.revokeObjectURL(url);
}

// DONOR SEARCH AND SEEKER REQUEST FORM
function setupSearch() {
  const form = document.getElementById("donorSearchForm");
  if (!form) return;

  const output = document.getElementById("donorSearchResults");
  const requestPanel = document.getElementById("requestPanel");
  const requestForm = document.getElementById("sendRequestForm");
  const requestMessage = document.getElementById("requestMessage");

  if (output) output.innerHTML = '<div class="empty">Choose a blood group and enter an area, then select <b>Search donors</b>.</div>';

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const blood = document.getElementById("searchBlood").value;
    const area = document.getElementById("searchArea").value.trim().toLowerCase().replace(/\s+/g, " ");
    const availability = document.getElementById("searchAvailability").value;
    const data = getData();

    const results = data.donors.filter(d => {
      const donorArea = String(d.area || "").trim().toLowerCase().replace(/\s+/g, " ");
      return d.blood === blood && donorArea.includes(area) &&
        (!availability || d.available === availability);
    });

    requestPanel?.classList.add("hidden");
    requestMessage?.classList.add("hidden");

    if (!results.length) {
      output.innerHTML = `<div class="empty"><h3>No donor available</h3><p>No registered ${esc(blood)} donors were found in <b>${esc(area)}</b>${availability ? ` with status <b>${esc(availability)}</b>` : ""}. Try a nearby area or contact a licensed blood bank / hospital.</p></div>`;
      return;
    }

    output.innerHTML = `<p class="search-count">${results.length} matching donor(s) found</p>` + results.map(d => `
      <article class="card">
        <div class="eyebrow">${esc(d.type)} DONOR</div>
        <h3>${esc(d.blood)} blood group</h3>
        <p><b>Area:</b> ${esc(d.area)}</p>
        <p><b>Availability:</b> <span class="status ${d.available === "Available" ? "accepted" : "pending"}">${esc(d.available)}</span></p>
        <p><b>Last donation:</b> ${dateLabel(d.lastDonation)}</p>
        <button class="btn" type="button" data-select-donor="${esc(d.id)}" ${d.available !== "Available" ? "disabled" : ""}>
          ${d.available === "Available" ? "Send request" : "Currently unavailable"}
        </button>
      </article>`).join("");

    output.querySelectorAll("[data-select-donor]").forEach(button => {
      button.addEventListener("click", () => {
        document.getElementById("selectedDonorId").value = button.dataset.selectDonor;
        document.getElementById("requestSeekerId").value = "";
        requestMessage?.classList.add("hidden");
        requestPanel?.classList.remove("hidden");
      });
    });
  });

  requestForm?.addEventListener("submit", event => {
    event.preventDefault();
    if (!requestForm.reportValidity()) return;

    const data = getData();
    const donorId = document.getElementById("selectedDonorId").value;
    const seekerId = document.getElementById("requestSeekerId").value.trim();
    const donor = data.donors.find(d => d.id === donorId);
    const seeker = data.seekers.find(s => s.id === seekerId);

    if (!seeker) return showMessage(requestMessage, "Seeker ID not found. Register as a seeker first and use the ID shown after registration.", true);
    if (!donor || donor.available !== "Available") return showMessage(requestMessage, "This donor is no longer available. Please search again.", true);
    if (seeker.blood !== donor.blood) return showMessage(requestMessage, "Blood group does not match the seeker's registered requirement.", true);
    if (data.requests.some(r => r.donorId === donorId && r.seekerId === seekerId && r.status === "Pending")) {
      return showMessage(requestMessage, "You already have a pending request for this donor.", true);
    }

    const request = { id: makeId("REQ"), donorId, seekerId, status: "Pending", createdAt: new Date().toISOString(), reviewedAt: null, pointsCredited: false };
    data.requests.push(request);
    saveData(data);
    showMessage(requestMessage, `Request sent successfully! Your request ID is ${request.id}. You can track it on the Track Requests page.`);
    document.getElementById("requestSeekerId").value = "";
  });
}

// SEEKER REQUEST TRACKER
// Shows the same full seeker profile available on the dashboard, plus every request.
function setupRequestTracker() {
  const form = document.getElementById("requestTrackerForm");
  if (!form) return;

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const id = form.elements.seekerId.value.trim();
    const data = getData();
    const seeker = data.seekers.find(s => s.id === id);
    const output = document.getElementById("trackedRequests");

    if (!seeker) {
      output.innerHTML = '<div class="alert error">Seeker ID not found. Please enter the exact ID shown after registration.</div>';
      return;
    }

    const items = data.requests
      .filter(r => r.seekerId === id)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

    const counts = { Pending: 0, Accepted: 0, Rejected: 0 };
    items.forEach(request => {
      if (Object.prototype.hasOwnProperty.call(counts, request.status)) counts[request.status]++;
    });

    output.innerHTML = `
      <section class="card">
        <div class="eyebrow">SEEKER REGISTRATION RECORD</div>
        <h2>${esc(seeker.name)}</h2>
        <div class="field-grid record-grid">
          <p><b>Seeker ID:</b><br>${esc(seeker.id)}</p>
          <p><b>Mobile number:</b><br>${esc(seeker.phone)}</p>
          <p><b>Required blood group:</b><br>${esc(seeker.blood)}</p>
          <p><b>Units required:</b><br>${Number(seeker.units)}</p>
          <p><b>City / local area:</b><br>${esc(seeker.area)}</p>
          <p><b>Hospital:</b><br>${esc(seeker.hospital)}</p>
          <p><b>Urgency:</b><br>${esc(seeker.urgency)}</p>
          <p><b>Registered on:</b><br>${dateLabel(String(seeker.createdAt || "").slice(0, 10))}</p>
          <p class="field full"><b>Additional medical information:</b><br>${esc(seeker.condition || "Not provided")}</p>
        </div>
      </section>

      <section class="card" style="margin-top:18px">
        <div class="eyebrow">REQUEST SUMMARY</div>
        <h3>Your request status</h3>
        <div class="stats">
          <div class="stat"><strong>${items.length}</strong><span>Total requests</span></div>
          <div class="stat"><strong>${counts.Pending}</strong><span>Pending</span></div>
          <div class="stat"><strong>${counts.Accepted}</strong><span>Accepted</span></div>
          <div class="stat"><strong>${counts.Rejected}</strong><span>Rejected</span></div>
        </div>
      </section>

      <h2 style="margin:24px 0 12px">Your request history</h2>
      ${items.length ? items.map(request => {
        const donor = data.donors.find(d => d.id === request.donorId);
        const status = String(request.status || "Pending");
        const dateCreated = request.createdAt ? dateLabel(String(request.createdAt).slice(0, 10)) : "Not recorded";
        return `<article class="card" style="margin-top:15px">
          <div class="eyebrow">BLOOD REQUEST</div>
          <h3>${esc(request.id)}</h3>
          <p><b>Status:</b> <span class="status ${esc(status.toLowerCase())}">${esc(status)}</span></p>
          <p><b>Requested on:</b> ${dateCreated}</p>
          <p><b>Blood group requested:</b> ${esc(seeker.blood)}</p>
          <p><b>Units requested:</b> ${Number(seeker.units)}</p>
          <p><b>Hospital:</b> ${esc(seeker.hospital)}</p>
          <p><b>Donor:</b> ${esc(donor?.name || "Donor record unavailable")}</p>
          <p><b>Donor ID:</b> ${esc(donor?.id || "Not available")}</p>
          <p><b>Donor blood group:</b> ${esc(donor?.blood || "Not available")}</p>
          <p><b>Donor area:</b> ${esc(donor?.area || "Not available")}</p>
          ${request.reviewedAt ? `<p><b>Reviewed on:</b> ${dateLabel(request.reviewedAt)}</p>` : ""}
          ${status === "Accepted" ? `<div class="alert">Your request has been accepted. ${request.pointsCredited ? `The completed donation was verified and ${Number(request.creditedPoints || 0)} points were credited to the donor.` : "Please coordinate with the donor and hospital."}<br>Donor contact: <b>${esc(donor?.phone || "Not available")}</b></div>` : ""}
          ${status === "Pending" ? '<div class="notice">Your request is pending. The admin has not reviewed it yet.</div>' : ""}
          ${status === "Rejected" ? '<div class="alert error">This request was rejected. You can search for another available donor or contact a blood bank.</div>' : ""}
        </article>`;
      }).join("") : '<div class="empty">Your seeker registration was found, but you have not sent a blood request yet. Go to Find Blood to search for an available donor and send a request.</div>'}
    `;
  });

  // A link from the registration success message can open this page with the ID prefilled.
  const linkedId = new URLSearchParams(window.location.search).get("id");
  if (linkedId) {
    form.elements.seekerId.value = linkedId;
    if (form.checkValidity()) form.requestSubmit();
  }
}

// ADMIN: only one approval action can award points for each request.
function setupAdmin() {
  const login = document.getElementById("adminLogin");
  if (!login) return;
  login.addEventListener("submit", event => {
    event.preventDefault(); if (!login.reportValidity()) return;
    if (login.elements.pin.value !== ADMIN_DEMO_PIN) { showMessage(document.getElementById("adminLoginMessage"), "Incorrect demo PIN.", true); return; }
    sessionStorage.setItem("bcAdminDemo", "yes");
    document.getElementById("adminWorkspace").classList.remove("hidden");
    login.classList.add("hidden");
    renderAdminRequests();
  });
  if (sessionStorage.getItem("bcAdminDemo") === "yes") {
    document.getElementById("adminWorkspace").classList.remove("hidden"); login.classList.add("hidden"); renderAdminRequests();
  }
}
function renderAdminRequests() {
  const output = document.getElementById("adminRequests");
  if (!output) return;

  const data = getData();
  const all = data.requests;
  const counts = {
    total: all.length,
    pending: all.filter(r => r.status === "Pending").length,
    accepted: all.filter(r => r.status === "Accepted").length,
    rejected: all.filter(r => r.status === "Rejected").length
  };

  const stats = document.getElementById("adminStats");
  if (stats) stats.innerHTML = `
    <div class="stat"><strong>${data.donors.length}</strong><span>Registered donors</span></div>
    <div class="stat"><strong>${data.seekers.length}</strong><span>Registered seekers</span></div>
    <div class="stat"><strong>${counts.total}</strong><span>Total requests</span></div>
    <div class="stat"><strong>${counts.pending}</strong><span>Pending requests</span></div>
    <div class="stat"><strong>${counts.accepted}</strong><span>Accepted requests</span></div>
    <div class="stat"><strong>${counts.rejected}</strong><span>Rejected requests</span></div>`;

  // Keep a complete registration register in the admin section, even when no request exists.
  renderAdminRegistrationRecords(data);

  const requests = [...all].reverse();
  if (!requests.length) {
    output.innerHTML = '<div class="empty">No requests have been submitted yet. Donor and seeker registrations are still listed in the record sections below.</div>';
    return;
  }

  output.innerHTML = requests.map(r => {
    const donor = data.donors.find(d => d.id === r.donorId);
    const seeker = data.seekers.find(s => s.id === r.seekerId);
    if (!donor || !seeker) return `<article class="card"><h3>${esc(r.id)}</h3><p class="alert error">A donor or seeker record is missing for this request.</p></article>`;
    const award = donor.type === "Emergency" ? 20 : 10;
    const created = r.createdAt ? dateLabel(String(r.createdAt).slice(0, 10)) : "Not recorded";
    return `<article class="card" style="margin-bottom:15px">
      <div class="eyebrow">DONATION REQUEST</div><h3>${esc(r.id)}</h3>
      <p><b>Status:</b> <span class="status ${esc(String(r.status).toLowerCase())}">${esc(r.status)}</span></p>
      <p><b>Donor:</b> ${esc(donor.name)} (${esc(donor.id)})</p>
      <p><b>Donor phone:</b> ${esc(donor.phone)} &nbsp; <b>Category:</b> ${esc(donor.type)}</p>
      <p><b>Donor blood group:</b> ${esc(donor.blood)} &nbsp; <b>Availability:</b> ${esc(donor.available)}</p>
      <p><b>Seeker:</b> ${esc(seeker.name)} (${esc(seeker.id)})</p>
      <p><b>Seeker phone:</b> ${esc(seeker.phone)} &nbsp; <b>Required blood:</b> ${esc(seeker.blood)}</p>
      <p><b>Units requested:</b> ${Number(seeker.units)} &nbsp; <b>Urgency:</b> ${esc(seeker.urgency)}</p>
      <p><b>Hospital:</b> ${esc(seeker.hospital)} &nbsp; <b>Area:</b> ${esc(seeker.area)}</p>
      <p><b>Request submitted:</b> ${created}</p>
      ${r.reviewedAt ? `<p><b>Reviewed on:</b> ${dateLabel(r.reviewedAt)}</p>` : ""}
      ${r.status === "Pending" ? `<div class="notice">Only approve after confirming the donation was completed and verified. Approval credits <b>${award} points</b> to this donor.</div><div class="actions"><button class="btn btn-green btn-small" type="button" data-approve="${esc(r.id)}">Approve verified donation (+${award} points)</button><button class="btn btn-danger btn-small" type="button" data-reject="${esc(r.id)}">Reject request</button></div>` : r.status === "Accepted" ? `<div class="alert">Accepted. ${r.pointsCredited ? `${Number(r.creditedPoints)} points credited once to donor.` : "No points credited."}</div>` : '<div class="alert error">Request rejected. No points were awarded.</div>'}
    </article>`;
  }).join("");

  output.querySelectorAll("[data-approve]").forEach(button => button.addEventListener("click", () => approveDonation(button.dataset.approve)));
  output.querySelectorAll("[data-reject]").forEach(button => button.addEventListener("click", () => rejectRequest(button.dataset.reject)));
}

function renderAdminRegistrationRecords(data) {
  const donorOutput = document.getElementById("adminDonorRecords");
  const seekerOutput = document.getElementById("adminSeekerRecords");
  const requestOutput = document.getElementById("adminRequestRecords");

  if (donorOutput) {
    const donors = [...data.donors].reverse();
    donorOutput.innerHTML = donors.length ? `
      <div class="data-table-wrap"><table>
        <thead><tr><th>Donor ID</th><th>Name</th><th>Age</th><th>Mobile</th><th>Blood group</th><th>Area</th><th>Category</th><th>Availability</th><th>Last donation</th><th>Registered</th><th>Points</th><th>Passes claimed</th></tr></thead>
        <tbody>${donors.map(d => {
          const points = (d.donations || []).reduce((sum, item) => sum + Number(item.points || 0), 0);
          return `<tr>
            <td>${esc(d.id)}</td><td>${esc(d.name)}</td><td>${Number(d.age || 0)}</td><td>${esc(d.phone)}</td>
            <td>${esc(d.blood)}</td><td>${esc(d.area)}</td><td>${esc(d.type)}</td><td>${esc(d.available)}</td>
            <td>${dateLabel(d.lastDonation)}</td><td>${dateLabel(String(d.createdAt || "").slice(0,10))}</td>
            <td>${points}</td><td>${(d.passClaims || []).length}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>` : '<div class="empty">No donor registrations have been recorded yet.</div>';
  }

  if (seekerOutput) {
    const seekers = [...data.seekers].reverse();
    seekerOutput.innerHTML = seekers.length ? `
      <div class="data-table-wrap"><table>
        <thead><tr><th>Seeker ID</th><th>Name</th><th>Mobile</th><th>Required blood</th><th>Units</th><th>Area</th><th>Hospital</th><th>Urgency</th><th>Medical information</th><th>Registered</th></tr></thead>
        <tbody>${seekers.map(s => `<tr>
          <td>${esc(s.id)}</td><td>${esc(s.name)}</td><td>${esc(s.phone)}</td><td>${esc(s.blood)}</td>
          <td>${Number(s.units || 0)}</td><td>${esc(s.area)}</td><td>${esc(s.hospital)}</td><td>${esc(s.urgency)}</td>
          <td>${esc(s.condition || "Not provided")}</td><td>${dateLabel(String(s.createdAt || "").slice(0,10))}</td>
        </tr>`).join("")}</tbody>
      </table></div>` : '<div class="empty">No seeker registrations have been recorded yet.</div>';
  }

  if (requestOutput) {
    const requests = [...data.requests].reverse();
    requestOutput.innerHTML = requests.length ? `
      <div class="data-table-wrap"><table>
        <thead><tr><th>Request ID</th><th>Seeker</th><th>Donor</th><th>Blood group</th><th>Hospital</th><th>Status</th><th>Submitted</th><th>Reviewed</th><th>Points credited</th></tr></thead>
        <tbody>${requests.map(r => {
          const seeker = data.seekers.find(s => s.id === r.seekerId);
          const donor = data.donors.find(d => d.id === r.donorId);
          return `<tr>
            <td>${esc(r.id)}</td><td>${esc(seeker?.name || "Not found")}<br><small>${esc(r.seekerId)}</small></td>
            <td>${esc(donor?.name || "Not found")}<br><small>${esc(r.donorId)}</small></td>
            <td>${esc(seeker?.blood || "—")}</td><td>${esc(seeker?.hospital || "—")}</td>
            <td><span class="status ${esc(String(r.status || "Pending").toLowerCase())}">${esc(r.status || "Pending")}</span></td>
            <td>${r.createdAt ? dateLabel(String(r.createdAt).slice(0,10)) : "Not recorded"}</td>
            <td>${r.reviewedAt ? dateLabel(r.reviewedAt) : "Not reviewed"}</td><td>${r.pointsCredited ? Number(r.creditedPoints || 0) : 0}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>` : '<div class="empty">No request records are available yet.</div>';
  }
}

function approveDonation(requestId) {
  const data = getData();
  const request = data.requests.find(r => r.id === requestId);
  if (!request || request.status !== "Pending" || request.pointsCredited) { alert("This request has already been reviewed. Points cannot be added again."); renderAdminRequests(); return; }
  const donor = data.donors.find(d => d.id === request.donorId);
  const seeker = data.seekers.find(s => s.id === request.seekerId);
  if (!donor || !seeker) { alert("Donor or seeker record is missing."); return; }
  const points = donor.type === "Emergency" ? 20 : 10;
  const approvedAt = today();
  donor.donations ||= [];
  donor.donations.push({ requestId: request.id, approvedAt, donorType: donor.type, points, seekerName: seeker.name });
  request.status = "Accepted";
  request.reviewedAt = approvedAt;
  request.pointsCredited = true;
  request.creditedPoints = points;
  saveData(data);
  renderAdminRequests();
}
function rejectRequest(requestId) {
  const data = getData();
  const request = data.requests.find(r => r.id === requestId);
  if (!request || request.status !== "Pending") { alert("This request has already been reviewed."); return; }
  request.status = "Rejected"; request.reviewedAt = today(); request.pointsCredited = false; request.creditedPoints = 0;
  saveData(data); renderAdminRequests();
}

// START ONLY THE FEATURES PRESENT ON THIS PAGE.
window.addEventListener("storage", event => {
  if (event.key === STORAGE_KEY && sessionStorage.getItem("bcAdminDemo") === "yes") {
    renderAdminRequests();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  setupCommon(); setupDonorForm(); setupSeekerForm(); setupDashboard();
  setupSearch(); setupRequestTracker(); setupAdmin();
});
