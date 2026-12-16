import { auth, db, configured } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { doc, getDoc, onSnapshot, setDoc, updateDoc, serverTimestamp, deleteField, deleteDoc } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const msg = document.getElementById("profileMessage"), view = document.getElementById("profileView"), adminPanel = document.getElementById("adminEditPanel");
const targetId = new URLSearchParams(location.search).get("id");
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials = name => String(name || "HHS").trim().split(/\s+/).slice(0,2).map(part => part[0] || "").join("").toUpperCase();
const safeImageUrl = value => { try { const url = new URL(String(value || "")); return url.protocol === "https:" && url.hostname === "raw.githubusercontent.com" ? url.href : ""; } catch { return ""; } };
const safeLink = (url, label) => { try { const u = new URL(String(url || "")); return ["https:","http:"].includes(u.protocol) ? `<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${label}</a>` : ""; } catch { return ""; } };
function field(label, value) { return value !== undefined && value !== null && String(value).trim() !== "" ? `<div class="profile-field"><small>${esc(label)}</small><p>${esc(value)}</p></div>` : ""; }
function render(member, uid, currentUid) {
  if (member.status !== "approved") { msg.textContent = "This approved member profile is unavailable."; view.classList.add("hidden"); return; }
  const name = member.fullName || member.name || "Batch Member", social = member.socialLinks || {};
  const imageUrl = safeImageUrl(member.profileImage || member.profilePictureUrl);
  const picture = imageUrl ? `<img src="${esc(imageUrl)}" alt="${esc(name)}" referrerpolicy="no-referrer">` : `<span>${esc(initials(name))}</span>`;
  const contacts = member.contactVisibility === true ? field("Email address", member.publicEmail) + field("Phone number", member.publicPhone) : "";
  const socialLinks = safeLink(social.facebook, "Facebook") + safeLink(social.instagram, "Instagram") + safeLink(social.linkedin, "LinkedIn");
  const socialSection = socialLinks ? `<section class="profile-social"><h3>Connect</h3><div>${socialLinks}</div></section>` : "";
  const otherFields = field("Batch / SSC year", member.batch || member.graduationYear) + field("Student ID", member.studentId || member.studentID) + field("Profession / Occupation", member.profession || member.occupation) + field("Designation", member.designation) + field("Organization", member.organization || member.company) + field("Current location", member.location || member.presentAddress) + field("Permanent address", member.permanentAddress) + field("Blood group", member.bloodGroup) + field("Website", member.website) + field("Other information", member.otherPublicInfo);
  view.innerHTML = `<div class="profile-cover"></div><div class="profile-main"><div class="profile-heading"><div class="profile-photo">${picture}</div><div class="profile-identity"><span class="profile-kicker">HAZARABARI HIGH SCHOOL · SSC 2018</span><h2>${esc(name)}</h2>${member.nickname ? `<p class="profile-nickname">Known as “${esc(member.nickname)}”</p>` : ""}<span class="status-pill">Approved member</span></div></div>${member.bio ? `<section class="profile-bio"><h3>About me</h3><p>${esc(member.bio)}</p></section>` : ""}<div class="profile-details">${otherFields}${contacts}</div>${socialSection}<div class="profile-actions"><a class="btn btn-outline back-members-btn" href="members.html">Back to members</a>${currentUid === uid ? '<a class="btn btn-gold" href="dashboard.html#edit-profile">Edit my profile</a>' : ""}</div></div>`;
  const image = view.querySelector(".profile-photo img"); image?.addEventListener("error", () => { const holder = image.parentElement; if (holder) holder.innerHTML = `<span>${esc(initials(name))}</span>`; }, { once: true });
  view.classList.remove("hidden"); msg.classList.add("hidden");
}
function editorMarkup(member) {
  const text = (name,label,value,max=180) => `<label>${label}<input name="${name}" maxlength="${max}" value="${esc(value || "")}"></label>`;
  const url = (name,label,value) => `<label>${label}<input type="url" name="${name}" value="${esc(value || "")}" placeholder="https://…"></label>`;
  return `<div class="form-grid">${text("fullName","Full name",member.fullName || member.name,70)}${text("nickname","Nickname",member.nickname,40)}${text("batch","Batch / SSC year",member.batch || "SSC 2018",40)}${text("studentId","Student ID",member.studentId || member.studentID,50)}${text("profession","Profession / Occupation",member.profession || member.occupation,100)}${text("designation","Designation",member.designation,100)}${text("organization","Organization",member.organization || member.company,120)}${text("location","Current location",member.location || member.presentAddress,180)}${url("website","Website",member.website)}${text("otherPublicInfo","Other public information",member.otherPublicInfo,300)}${text("presentAddress","Present address",member.presentAddress,180)}${text("permanentAddress","Permanent address",member.permanentAddress,180)}${text("bloodGroup","Blood group",member.bloodGroup,5)}<label class="wide">Profile Picture URL (GitHub raw image)<input type="url" name="profileImage" value="${esc(member.profileImage || member.profilePictureUrl || "")}" placeholder="https://raw.githubusercontent.com/USERNAME/REPOSITORY/main/images/profile.jpg"><small>Use a direct raw.githubusercontent.com image URL.</small><img class="profile-preview hidden" id="adminProfilePreview" alt="Profile preview"></label>${url("facebook","Facebook URL",member.socialLinks?.facebook)}${url("instagram","Instagram URL",member.socialLinks?.instagram)}${url("linkedin","LinkedIn URL",member.socialLinks?.linkedin)}<label class="wide">Bio / About<textarea name="bio" maxlength="1000" rows="4">${esc(member.bio || "")}</textarea></label>${text("publicEmail","Email address",member.publicEmail,120)}${text("publicPhone","Phone number",member.publicPhone,25)}<label class="check-row"><input type="checkbox" name="contactVisibility" ${member.contactVisibility === true ? "checked" : ""}> Show contact information to approved members</label></div><div class="form-actions"><button class="btn btn-gold" type="submit">Save profile changes</button></div>`;
}
function verifyImageUrl(url) { return new Promise((resolve,reject) => { const image = new Image(); image.onload = () => resolve(true); image.onerror = () => reject(new Error("That GitHub URL could not be loaded as an image. Check the direct raw image URL.")); image.src = url; }); }
function formPayload(form) {
  const fd = new FormData(form), image = String(fd.get("profileImage") || "").trim();
  if (image && !safeImageUrl(image)) throw new Error("Use a valid direct GitHub raw image URL (raw.githubusercontent.com).");
  const value = name => String(fd.get(name) || "").trim();
  return { fullName:value("fullName"), name:value("fullName"), nickname:value("nickname"), batch:value("batch"), studentId:value("studentId"), profession:value("profession"), designation:value("designation"), organization:value("organization"), location:value("location"), website:value("website"), otherPublicInfo:value("otherPublicInfo"), presentAddress:value("presentAddress"), permanentAddress:value("permanentAddress"), bloodGroup:value("bloodGroup"), bio:value("bio"), profileImage:image, socialLinks:{facebook:value("facebook"),instagram:value("instagram"),linkedin:value("linkedin")}, publicEmail:value("publicEmail"), publicPhone:value("publicPhone"), contactVisibility:fd.has("contactVisibility"), updatedAt:serverTimestamp() };
}
async function publishMemberProfile(uid,payload,status) {
  const memberUpdate = { ...payload, status };
  if (!payload.contactVisibility) { memberUpdate.publicEmail = deleteField(); memberUpdate.publicPhone = deleteField(); }
  await updateDoc(doc(db,"members",uid),memberUpdate);
  if (status === "approved") {
    const publicData = { ...payload, uid, status:"approved" };
    if (!payload.contactVisibility) { publicData.publicEmail = deleteField(); publicData.publicPhone = deleteField(); }
    await setDoc(doc(db,"publicProfiles",uid),publicData,{merge:true});
  } else await deleteDoc(doc(db,"publicProfiles",uid));
}

if (!configured) msg.textContent = "Firebase is not configured.";
else if (!targetId) msg.textContent = "Profile not found.";
else onAuthStateChanged(auth, async user => {
  if (!user) { msg.textContent = "Sign in with an approved HHS18 member account to view member profiles."; return; }
  msg.textContent = "Verifying membership access…";
  try {
    const [ownMemberSnap, adminSnap] = await Promise.all([getDoc(doc(db,"members",user.uid)),getDoc(doc(db,"admins",user.uid))]);
    const adminData = adminSnap.exists() ? adminSnap.data() : {};
    const isAdmin = adminData.isAdmin === true || adminData.role === "admin";
    if (!isAdmin && (!ownMemberSnap.exists() || ownMemberSnap.data().status !== "approved")) { msg.textContent = "Only approved HHS18 members can view member profiles."; return; }
    onSnapshot(doc(db,"publicProfiles",targetId), snapshot => {
      if (!snapshot.exists() || snapshot.data().status !== "approved") { msg.textContent = "This approved member profile is unavailable."; view.classList.add("hidden"); return; }
      render(snapshot.data(),targetId,user.uid);
    }, error => { console.error("Profile listener failed:",error); msg.textContent = "Could not load this profile. Please try again later."; });

    if (isAdmin && targetId !== user.uid) {
      const memberSnap = await getDoc(doc(db,"members",targetId));
      if (!memberSnap.exists()) return;
      const memberData = memberSnap.data(), privateSnap = await getDoc(doc(db,"memberPrivate",targetId));
      const data = { ...memberData, ...(privateSnap.exists() ? privateSnap.data() : {}) };
      adminPanel.classList.remove("hidden");
      const form = document.getElementById("adminProfileForm");
      form.innerHTML = editorMarkup(data) + `<label class="form-group">Member status<select name="status"><option value="approved" ${data.status === "approved" ? "selected" : ""}>Approved</option><option value="pending" ${data.status === "pending" ? "selected" : ""}>Pending</option><option value="rejected" ${data.status === "rejected" ? "selected" : ""}>Rejected</option><option value="suspended" ${data.status === "suspended" ? "selected" : ""}>Suspended</option></select></label>`;
      const imageInput = form.elements.namedItem("profileImage"), preview = document.getElementById("adminProfilePreview");
      const previewImage = value => { const src = safeImageUrl(value); if (!src) { preview.removeAttribute("src"); preview.classList.add("hidden"); return; } preview.src = src; preview.classList.remove("hidden"); preview.onerror = () => preview.classList.add("hidden"); };
      imageInput?.addEventListener("input",() => previewImage(imageInput.value)); previewImage(imageInput?.value);
      form.addEventListener("submit",async event => { event.preventDefault(); try { const payload = formPayload(form), status = String(new FormData(form).get("status") || "pending"); if (payload.profileImage) await verifyImageUrl(payload.profileImage); const privateContact = { publicEmail:payload.publicEmail,publicPhone:payload.publicPhone }; if (!payload.contactVisibility) { await setDoc(doc(db,"memberPrivate",targetId),privateContact,{merge:true}); payload.publicEmail=deleteField(); payload.publicPhone=deleteField(); } await publishMemberProfile(targetId,payload,status); msg.textContent="Member profile updated successfully."; } catch(error) { console.error("Admin profile update failed:",error); msg.textContent=error.message || "Admin update failed. Check Firestore rules."; } });
    }
  } catch(error) { console.error("Profile access check failed:",error); msg.textContent = error.code === "permission-denied" ? "Your account does not have permission to view this profile." : "Could not verify your membership. Please try again."; }
});
