import { auth, db, configured } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  doc,
  setDoc
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const form = document.getElementById("authForm");
const message = document.getElementById("formMessage");
const submitButton = document.getElementById("submitBtn");
const resetPasswordButton = document.getElementById("resetPassword");

function showMessage(text) {
  if (message) message.textContent = text;
}

function getAuthErrorMessage(errorCode) {
  const messages = {
    "auth/email-already-in-use": "This email address is already registered.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-credential": "The email address or password is incorrect.",
    "auth/too-many-requests": "Too many attempts. Please try again later."
  };

  return messages[errorCode] || "The request could not be completed. Please try again.";
}

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!configured) {
      showMessage("Firebase is not configured. Follow the README instructions.");
      return;
    }

    if (submitButton) submitButton.disabled = true;
    showMessage("Please wait…");

    const formData = new FormData(form);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();

    try {
      if (form.dataset.mode === "register") {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

        await updateProfile(credential.user, { displayName: name });

        await setDoc(doc(db, "members", credential.user.uid), {
          uid: credential.user.uid,
          name,
          email,
          batch: "SSC 2018",
          status: "pending",
          joinedAt: Date.now()
        });

        await sendEmailVerification(credential.user);

        showMessage(
          "Account created. Verify your email; administrator approval is required before directory access."
        );

        form.reset();
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        window.location.href = "dashboard.html";
      }
    } catch (error) {
      console.error("Authentication request failed:", error);
      showMessage(getAuthErrorMessage(error.code));
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

if (resetPasswordButton) {
  resetPasswordButton.addEventListener("click", async (event) => {
    event.preventDefault();

    const emailInput = document.getElementById("email");
    const email = emailInput?.value.trim() ?? "";

    if (!email) {
      showMessage("Enter your email address first.");
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      showMessage("Password reset email sent.");
    } catch (error) {
      console.error("Password reset failed:", error);
      showMessage(getAuthErrorMessage(error.code));
    }
  });
}
