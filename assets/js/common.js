import { auth } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const getElement = (id) => document.getElementById(id);

const menuToggle = getElement("menuToggle");
const mainNavigation = getElement("mainNav");

if (menuToggle && mainNavigation) {
  menuToggle.addEventListener("click", () => {
    const isOpen = mainNavigation.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Toggle navigation");
  });
}

mainNavigation?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNavigation.classList.remove("open");
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Toggle navigation");
  });
});

const yearElement = getElement("year");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

const loginButton = getElement("loginBtn");
const joinButton = getElement("joinBtn");

if (auth) {
  onAuthStateChanged(auth, (user) => {
    if (loginButton) {
      loginButton.textContent = user ? "Profile" : "Member Login";
      loginButton.href = user ? "dashboard.html" : "login.html";
    }

    if (joinButton) {
      joinButton.textContent = user ? "Logout" : "Join Batch";
      joinButton.href = user ? "#logout" : "register.html";

      joinButton.onclick = user
        ? async (event) => {
            event.preventDefault();

            try {
              await signOut(auth);
              window.location.href = "index.html";
            } catch (error) {
              console.error("Sign out failed:", error);
            }
          }
        : null;
    }
  });
}

const toastElement = getElement("toast");

window.showToast = (message) => {
  if (!toastElement) return;

  toastElement.textContent = message;
  toastElement.classList.add("show");

  window.setTimeout(() => {
    toastElement.classList.remove("show");
  }, 2600);
};
