import { db, configured } from "./firebase.js";

import {
  collection,
  getDocs,
  limit,
  orderBy,
  query
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

async function loadPublishedContent(collectionName, elementId, contentType) {
  const container = document.getElementById(elementId);

  if (!container) return;

  if (!configured) {
    container.innerHTML =
      '<div class="empty-state">Firebase is not configured.</div>';
    return;
  }

  try {
    const contentQuery = query(
      collection(db, collectionName),
      orderBy("createdAt", "desc"),
      limit(20)
    );

    const snapshot = await getDocs(contentQuery);

    if (snapshot.empty) {
      container.innerHTML =
        `<div class="empty-state">No ${contentType}s have been published yet.</div>`;
      return;
    }

    const records = snapshot.docs.map((document) => document.data());

    container.innerHTML = records.map((record) => {
      if (contentType === "event") {
        return `
          <article class="event-card">
            <div class="event-date">
              ${escapeHtml(record.date || "BATCH EVENT")}
            </div>
            <h3>${escapeHtml(record.title)}</h3>
            <p>${escapeHtml(record.description)}</p>
          </article>
        `;
      }

      const publishedDate = record.createdAt
        ? new Date(record.createdAt).toLocaleDateString()
        : "";

      return `
        <article class="notice-item">
          <div>
            <small>${escapeHtml(publishedDate)}</small>
            <b>${escapeHtml(record.title)}</b>
            <p>${escapeHtml(record.body)}</p>
          </div>
        </article>
      `;
    }).join("");
  } catch (error) {
    console.error(`Unable to load ${collectionName}:`, error);
    container.innerHTML =
      '<div class="empty-state">Unable to load content. Check Firestore permissions and indexes.</div>';
  }
}

loadPublishedContent("events", "eventList", "event");
loadPublishedContent("notices", "noticeList", "notice");
