import { auth, db, configured } from "./firebase.js";

import { onAuthStateChanged } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const messageElement = document.getElementById("adminMessage");
const pendingMembersElement = document.getElementById("pendingMembers");
const adminContentElement = document.getElementById("adminContent");

let currentUserIsAdmin = false;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

function showMessage(message, isError = false) {
  if (!messageElement) return;

  messageElement.textContent = message;
  messageElement.classList.toggle("error", isError);
}

function getPublishingErrorMessage(error) {
  switch (error?.code) {
    case "permission-denied":
      return "Permission denied. Confirm that this account has admin access and that the latest Firestore rules are published.";
    case "unavailable":
      return "Firebase is temporarily unavailable. Please try again.";
    case "unauthenticated":
      return "Your session has expired. Please sign in again.";
    default:
      return "The item could not be published. Check the browser console for the Firebase error.";
  }
}

async function loadPendingMembers() {
  const pendingQuery = query(
    collection(db, "members"),
    where("status", "==", "pending")
  );

  const snapshot = await getDocs(pendingQuery);

  const members = snapshot.docs.map((memberDocument) => ({
    uid: memberDocument.id,
    ...memberDocument.data()
  }));

  if (!members.length) {
    pendingMembersElement.innerHTML =
      '<div class="empty-state">There are no pending registrations.</div>';
    return;
  }

  pendingMembersElement.innerHTML = members.map((member) => `
    <article class="dashboard-card">
      <b>${escapeHtml(member.name)}</b>
      <p class="muted">
        ${escapeHtml(member.batch)} · ${escapeHtml(member.uid)}
      </p>
      <a class="helper-link" href="profile.html?id=${encodeURIComponent(member.uid)}">View / edit profile ↗</a>

      <button
        class="btn btn-gold"
        type="button"
        data-approve="${escapeHtml(member.uid)}"
      >
        Approve
      </button>

      <button
        class="btn btn-outline"
        type="button"
        data-reject="${escapeHtml(member.uid)}"
      >
        Reject
      </button>
    </article>
  `).join("");

  pendingMembersElement
    .querySelectorAll("[data-approve]")
    .forEach((button) => {
      button.addEventListener("click", () => approveMember(button.dataset.approve));
    });

  pendingMembersElement
    .querySelectorAll("[data-reject]")
    .forEach((button) => {
      button.addEventListener("click", () => rejectMember(button.dataset.reject));
    });
}

async function approveMember(uid) {
  try {
    const memberRef = doc(db, "members", uid);
    const memberSnapshot = await getDoc(memberRef);
    if (!memberSnapshot.exists()) throw new Error("Member record not found.");
    const member = memberSnapshot.data();
    await updateDoc(memberRef, { status: "approved", approvedAt: Date.now() });
    const publicProfile = buildPublicProfile(uid, member);
    if (member.contactVisibility !== true) { publicProfile.publicEmail = deleteField(); publicProfile.publicPhone = deleteField(); }
    await setDoc(doc(db, "publicProfiles", uid), publicProfile, { merge: true });
    showMessage("Member approved successfully.");
    await loadPendingMembers();
  } catch (error) {
    console.error("Member approval failed:", error);
    showMessage("Could not approve this member. Check Firestore rules and permissions.", true);
  }
}

async function rejectMember(uid) {
  try {
    await updateDoc(doc(db, "members", uid), {
      status: "rejected",
      rejectedAt: Date.now()
    });
    await deleteDoc(doc(db, "publicProfiles", uid));

    showMessage("Registration rejected. The member record and authentication account were preserved.");
    await loadPendingMembers();
  } catch (error) {
    console.error("Member rejection failed:", error);
    showMessage("Could not reject this member.", true);
  }
}

function getFormPayload(form, collectionName) {
  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  payload.title = String(payload.title ?? "").trim();
  payload.createdAt = Date.now();
  payload.createdBy = auth.currentUser.uid;

  if (collectionName === "events") {
    payload.date = String(payload.date ?? "").trim();
    payload.description = String(payload.description ?? "").trim();
  }

  if (collectionName === "notices") {
    payload.body = String(payload.body ?? "").trim();
  }

  return payload;
}

async function publishContent(form, collectionName) {
  if (!currentUserIsAdmin || !auth.currentUser) {
    showMessage("Only an authenticated administrator can publish content.", true);
    return;
  }

  const submitButton = form.querySelector('button[type="submit"], button:not([type])');

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Publishing…";
  }

  try {
    const payload = getFormPayload(form, collectionName);

    if (!payload.title) {
      throw new Error("A title is required.");
    }

    await addDoc(collection(db, collectionName), payload);

    form.reset();
    showMessage(
      collectionName === "events"
        ? "Event published successfully."
        : "Notice published successfully."
    );
  } catch (error) {
    console.error(`Publishing to "${collectionName}" failed:`, error);
    showMessage(
      error.message && !error.code
        ? error.message
        : getPublishingErrorMessage(error),
      true
    );
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent =
        collectionName === "events" ? "Publish event" : "Publish notice";
    }
  }
}

function registerPublishingForms() {
  const eventForm = document.getElementById("eventForm");
  const noticeForm = document.getElementById("noticeForm");

  eventForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    publishContent(eventForm, "events");
  });

  noticeForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    publishContent(noticeForm, "notices");
  });
}

function buildPublicProfile(uid, member) {
  const profile = {
    uid, status: "approved",
    batch: member.batch || member.graduationYear || "SSC 2018",
    graduationYear: member.graduationYear || "2018",
    fullName: member.fullName || member.name || "Batch Member",
    nickname: member.nickname || "",
    studentId: member.studentId || member.studentID || "",
    profession: member.profession || member.occupation || "",
    designation: member.designation || "",
    organization: member.organization || member.company || "",
    location: member.location || member.presentAddress || "",
    website: member.website || "",
    otherPublicInfo: member.otherPublicInfo || "",
    presentAddress: member.presentAddress || "",
    permanentAddress: member.permanentAddress || "",
    bloodGroup: member.bloodGroup || "",
    bio: member.bio || "",
    profileImage: member.profileImage || member.profilePictureUrl || "",
    socialLinks: member.socialLinks || {},
    contactVisibility: member.contactVisibility === true,
    updatedAt: Date.now()
  };
  if (member.contactVisibility === true) {
    profile.publicEmail = member.publicEmail || "";
    profile.publicPhone = member.publicPhone || "";
  }
  return profile;
}

async function syncApprovedPublicProfiles() {
  const approvedSnapshot = await getDocs(query(collection(db, "members"), where("status", "==", "approved")));
  for (const memberDoc of approvedSnapshot.docs) {
    const member = memberDoc.data();
    const uid = memberDoc.id;
    const profile = buildPublicProfile(uid, member);
    if (member.contactVisibility !== true) {
      profile.publicEmail = deleteField();
      profile.publicPhone = deleteField();
    }
    await setDoc(doc(db, "publicProfiles", uid), profile, { merge: true });
  }
}

async function verifyAdministrator(user) {
  const adminSnapshot = await getDoc(doc(db, "admins", user.uid));

  if (!adminSnapshot.exists()) {
    return false;
  }

  const adminData = adminSnapshot.data();

  return adminData.isAdmin === true || adminData.role === "admin";
}

if (!configured) {
  showMessage("Firebase is not configured. Check firebase-config.js.", true);
} else {
  registerPublishingForms();

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = "login.html";
      return;
    }

    try {
      currentUserIsAdmin = await verifyAdministrator(user);

      if (!currentUserIsAdmin) {
        showMessage("Administrator access has not been assigned to this account.", true);
        return;
      }

      adminContentElement?.classList.remove("hidden");
      showMessage("Administrator access verified. Syncing approved public profiles…");

      await syncApprovedPublicProfiles();
      await loadPendingMembers();
      showMessage("Administrator access verified. Approved member profiles are synchronized.");
    } catch (error) {
      console.error("Administrator verification failed:", error);
      showMessage("Could not verify administrator permissions.", true);
    }
  });
}
