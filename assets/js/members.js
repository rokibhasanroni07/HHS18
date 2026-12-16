import { auth, db, configured } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { collection, doc, getDoc, onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const grid = document.getElementById("memberGrid");
const search = document.getElementById("memberSearch");
const count = document.getElementById("memberCount");
let approvedMembers = [];
let stopDirectory = null;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials = name => String(name || "HHS").trim().split(/\s+/).slice(0,2).map(part => part[0] || "").join("").toUpperCase();
const safeImage = value => { try { const u = new URL(String(value || "")); return u.protocol === "https:" && u.hostname === "raw.githubusercontent.com" ? u.href : ""; } catch { return ""; } };

function render() {
  if (!grid) return;
  const term = (search?.value || "").trim().toLocaleLowerCase();
  const rows = approvedMembers.filter(member => [member.fullName, member.name, member.nickname, member.profession, member.occupation, member.designation, member.organization, member.location, member.batch, member.studentId].some(value => String(value || "").toLocaleLowerCase().includes(term)));
  count.textContent = `${approvedMembers.length} approved member${approvedMembers.length === 1 ? "" : "s"}`;
  if (!rows.length) { grid.innerHTML = '<div class="empty-state">No members match your search. Try another name or nickname.</div>'; return; }
  grid.innerHTML = rows.map(member => {
    const name = member.fullName || member.name || "Batch Member";
    const imageUrl = safeImage(member.profileImage || member.profilePictureUrl);
    const image = imageUrl ? `<img src="${esc(imageUrl)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer">` : `<span>${esc(initials(name))}</span>`;
    const profession = member.designation || member.profession || member.occupation;
    const organization = member.organization || member.company;
    const location = member.location || member.presentAddress;
    return `<a class="member-card" href="profile.html?id=${encodeURIComponent(member.uid)}" aria-label="View ${esc(name)} profile"><div class="avatar member-avatar">${image}</div><b>${esc(name)}</b>${member.nickname ? `<small class="member-nickname">“${esc(member.nickname)}”</small>` : ""}<small>${esc(member.batch || member.graduationYear || "SSC 2018")}</small>${profession ? `<small>${esc(profession)}</small>` : ""}${organization ? `<small>${esc(organization)}</small>` : ""}${member.studentId || member.studentID ? `<small>Student ID: ${esc(member.studentId || member.studentID)}</small>` : ""}${location ? `<small>${esc(location)}</small>` : ""}<small>Approved member</small><span class="member-card-cta">View profile →</span></a>`;
  }).join("");
  grid.querySelectorAll("img").forEach(image => image.addEventListener("error", () => { const holder = image.closest(".member-avatar"); if (holder) holder.innerHTML = `<span>${esc(initials(image.alt))}</span>`; }, { once: true }));
}

function showGate(message, action = "") {
  approvedMembers = [];
  count.textContent = "Members directory";
  grid.innerHTML = `<div class="directory-gate"><h3>Members Directory</h3><p>${esc(message)}</p>${action}</div>`;
}

if (grid) {
  if (!configured) showGate("Firebase is not configured. Check firebase-config.js.");
  else {
    grid.innerHTML = '<div class="empty-state" role="status">Checking membership access…</div>';
    onAuthStateChanged(auth, async user => {
      stopDirectory?.(); stopDirectory = null; approvedMembers = [];
      if (!user) { showGate("Sign in with an approved HHS18 member account to view the directory.", '<a class="btn btn-gold" href="login.html">Member Login</a>'); return; }
      try {
        const [memberSnap, adminSnap] = await Promise.all([getDoc(doc(db, "members", user.uid)), getDoc(doc(db, "admins", user.uid))]);
        const isAdmin = adminSnap.exists() && (adminSnap.data().isAdmin === true || adminSnap.data().role === "admin");
        if (!isAdmin && (!memberSnap.exists() || memberSnap.data().status !== "approved")) {
          showGate("Only approved members can access the HHS18 Members Directory.", '<a class="btn btn-outline" href="dashboard.html">Go to Profile</a>'); return;
        }
        grid.innerHTML = '<div class="empty-state" role="status">Loading approved members…</div>';
        const approvedQuery = query(collection(db, "publicProfiles"), where("status", "==", "approved"));
        stopDirectory = onSnapshot(approvedQuery, snapshot => {
          approvedMembers = snapshot.docs.map(item => ({ uid: item.id, ...item.data() })).filter(member => member.status === "approved")
            .sort((a,b) => (a.fullName || a.name || "").localeCompare(b.fullName || b.name || ""));
          render();
        }, error => { console.error("Member directory listener failed:", error); showGate("Unable to load approved members. Please try again later."); });
      } catch (error) { console.error("Member access check failed:", error); showGate("Unable to verify your membership. Please sign in again."); }
    });
    search?.addEventListener("input", render);
  }
}
