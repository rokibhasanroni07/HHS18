import { auth, db, configured } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, deleteField } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
const $ = id => document.getElementById(id), form = $("profileForm"), message = $("profileFormMessage");
let currentMember = null, currentUid = null;
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl = value => { try { const url = new URL(String(value || "")); return url.protocol === "https:" && url.hostname === "raw.githubusercontent.com" ? url.href : ""; } catch { return ""; } };
function verifyImageUrl(url) { return new Promise((resolve,reject) => { const image = new Image(); image.onload = () => resolve(true); image.onerror = () => reject(new Error("That GitHub URL could not be loaded as an image. Check that it is a direct raw image URL.")); image.src = url; }); }
function toast(text) { const el=$("toast"); if(el){el.textContent=text;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800);} }
function fillForm(member) {
  const fields=["fullName","nickname","batch","studentId","profession","designation","organization","location","website","otherPublicInfo","bloodGroup","presentAddress","permanentAddress","bio","publicEmail","publicPhone"];
  fields.forEach(key=>{const element=form.elements.namedItem(key);if(element)element.value=member[key]||"";});
  form.elements.profileImage.value=member.profileImage||member.profilePictureUrl||"";
  ["facebook","instagram","linkedin"].forEach(key=>form.elements.namedItem(key).value=member.socialLinks?.[key]||"");
  form.elements.contactVisibility.checked=member.contactVisibility===true;
  updatePreview(member.profileImage||member.profilePictureUrl||"");
}
function updatePreview(value) {
  const image=$("profilePreview"), url=safeUrl(value);
  if(!image)return;
  if(!url){image.removeAttribute("src");image.classList.add("hidden");return;}
  image.src=url;image.classList.remove("hidden");
  image.onerror=()=>{image.removeAttribute("src");image.classList.add("hidden");};image.onload=()=>image.classList.remove("hidden");
}
function render(member,user) {
  currentMember=member;fillForm(member);
  const name=member.fullName||member.name||user.displayName||"HHS Member";
  $("profileName").textContent=name;
  $("memberStatus").textContent=member.status==="approved"?"Approved member":member.status==="rejected"?"Registration rejected":"Pending admin approval";
  $("dashboardMessage").textContent=member.status==="approved"?"Your membership is active. Keep your profile up to date so classmates can find you.":member.status==="rejected"?"Your registration was rejected. Please contact the HHS Batch 18 administrator for assistance.":"Your registration is waiting for administrator approval.";
  $("publicProfileLink").href=`profile.html?id=${encodeURIComponent(user.uid)}`;
  $("accountEmail").textContent=user.email||"—";$("accountUid").textContent=user.uid;$("accountStatus").textContent=member.status||"pending";
  const fields=[member.fullName||member.name,member.nickname,member.profileImage,member.profession,member.designation,member.organization,member.location,member.bio,member.socialLinks?.facebook||member.socialLinks?.instagram||member.socialLinks?.linkedin];
  const percent=Math.round(fields.filter(Boolean).length/fields.length*100);
  $("completionPercent").textContent=percent+"%";$("completionBar").style.width=percent+"%";$("completionHint").textContent=percent===100?"Your profile looks complete.":"Add the missing details to help classmates reconnect.";
  const image=safeUrl(member.profileImage||member.profilePictureUrl);
  $("myProfileCard").innerHTML=`<div class="mini-avatar">${image?`<img src="${esc(image)}" alt="">`:esc((name.match(/\b\w/g)||["H"]).slice(0,2).join("").toUpperCase())}</div><div><h3>${esc(name)}</h3><p>${esc(member.designation||member.profession||"Profession not added")}</p><small>${esc(member.organization||member.batch||"Hazrabari High School · SSC 2018")}</small></div>`;
  const avatar=$("myProfileCard").querySelector("img");avatar?.addEventListener("error",()=>{const holder=avatar.parentElement; if(holder) holder.textContent=(name.match(/\b\w/g)||["H"]).slice(0,2).join("").toUpperCase();}, {once:true});
}
$("logoutBtn")?.addEventListener("click",async()=>{await signOut(auth);location.href="index.html";});
form?.addEventListener("submit",async event=>{
  event.preventDefault();if(!auth.currentUser||!currentMember)return;
  const button=$("saveProfileBtn");button.disabled=true;button.textContent="Saving…";message.textContent="Saving your profile…";
  try {
    const fd=new FormData(form), value=key=>String(fd.get(key)||"").trim();
    const profileImage=value("profileImage");if(profileImage&&!safeUrl(profileImage))throw new Error("Use a valid direct GitHub raw image URL (raw.githubusercontent.com).");if(profileImage)await verifyImageUrl(profileImage);
    const payload={fullName:value("fullName"),name:value("fullName"),nickname:value("nickname"),batch:value("batch")||"SSC 2018",studentId:value("studentId"),profession:value("profession"),designation:value("designation"),organization:value("organization"),location:value("location"),website:value("website"),otherPublicInfo:value("otherPublicInfo"),bloodGroup:value("bloodGroup"),presentAddress:value("presentAddress"),permanentAddress:value("permanentAddress"),bio:value("bio"),profileImage,socialLinks:{facebook:value("facebook"),instagram:value("instagram"),linkedin:value("linkedin")},publicEmail:value("publicEmail"),publicPhone:value("publicPhone"),contactVisibility:fd.has("contactVisibility"),updatedAt:serverTimestamp()};
    const privateContact={publicEmail:payload.publicEmail,publicPhone:payload.publicPhone};
    const memberPayload={...payload};
    if(!payload.contactVisibility){await setDoc(doc(db,"memberPrivate",currentUid),privateContact,{merge:true});memberPayload.publicEmail=deleteField();memberPayload.publicPhone=deleteField();}
    await updateDoc(doc(db,"members",currentUid),memberPayload);
    if(currentMember.status==="approved"){
      const publicProfile={...payload,uid:currentUid,status:"approved"};
      if(!payload.contactVisibility){publicProfile.publicEmail=deleteField();publicProfile.publicPhone=deleteField();}
      await setDoc(doc(db,"publicProfiles",currentUid),publicProfile,{merge:true});
    }
    currentMember={...currentMember,...payload};render(currentMember,auth.currentUser);message.textContent="Profile saved successfully.";toast("Profile updated successfully.");
  } catch(error) { console.error("Profile save failed",error);message.textContent=error.message||"Could not save profile. Check your connection and Firestore rules.";toast("Profile could not be saved."); }
  finally {button.disabled=false;button.textContent="Save changes";}
});
form?.elements.profileImage?.addEventListener("input",event=>updatePreview(event.target.value));
$("cancelEditBtn")?.addEventListener("click",()=>{if(currentMember)fillForm(currentMember);message.textContent="Changes cancelled.";});
if(!configured)$("dashboardMessage").textContent="Firebase is not configured. Check firebase-config.js.";
else onAuthStateChanged(auth,async user=>{
  if(!user){location.href="login.html";return;}currentUid=user.uid;
  try {
    let snapshot=await getDoc(doc(db,"members",user.uid));
    if(!snapshot.exists())await setDoc(doc(db,"members",user.uid),{uid:user.uid,name:user.displayName||"",batch:"SSC 2018",status:"pending",contactVisibility:false,joinedAt:Date.now()});
    snapshot=await getDoc(doc(db,"members",user.uid));
    const privateSnapshot=await getDoc(doc(db,"memberPrivate",user.uid));
    render({...snapshot.data(),...(privateSnapshot.exists()?privateSnapshot.data():{})},user);
  } catch(error) {console.error(error);$("dashboardMessage").textContent="Could not load your profile. Check Firestore permissions.";}
});
