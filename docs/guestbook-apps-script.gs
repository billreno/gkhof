/**
 * Guest Book moderation backend — Google Apps Script Web App (free, no server).
 *
 * SETUP
 *  1. Create a Google Sheet named "GKHOF Guest Book". In row 1 add headers:
 *        A: Timestamp | B: Status | C: Name | D: Location | E: Message
 *  2. Extensions -> Apps Script, delete the sample code, paste this file.
 *  3. Optional: set NOTIFY_EMAIL to get an email for each new signature.
 *  4. Deploy -> New deployment -> Web app.
 *        Execute as: Me      Who has access: Anyone
 *     Copy the Web app URL (ends in /exec) into GUESTBOOK_ENDPOINT in src/guestBook.ts.
 *
 * MODERATION
 *  New signatures arrive with Status = "pending" and are never shown publicly.
 *  To publish one, change its Status cell to "approved". To reject it, set
 *  "rejected" or delete the row. No redeploy is needed; the site reads the
 *  approved rows live.
 */

var NOTIFY_EMAIL = ""; // e.g. "billy@example.com" — leave empty for no emails.
var SHEET_NAME = "";   // empty = first sheet in the spreadsheet.

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
}

function clean_(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Visitor submits the form: stored as pending. */
function doPost(e) {
  var data = {};
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    data = (e && e.parameter) || {};
  }
  if (data.website) return json_({ ok: true }); // honeypot
  var name = clean_(data.name, 60);
  var location = clean_(data.location, 60);
  var message = clean_(data.message, 400);
  if (!name || !message) return json_({ ok: false, error: "Name and message are required." });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([new Date(), "pending", name, location, message]);
  } finally {
    lock.releaseLock();
  }
  if (NOTIFY_EMAIL) {
    try {
      MailApp.sendEmail(NOTIFY_EMAIL, "New Guest Book signature: " + name,
        name + (location ? " (" + location + ")" : "") + "\n\n" + message +
        "\n\nApprove it by setting Status to \"approved\" in the Guest Book sheet.");
    } catch (err) {}
  }
  return json_({ ok: true, status: "pending" });
}

/** The Hall reads this: ONLY rows whose Status is "approved". */
function doGet() {
  var values = sheet_().getDataRange().getValues();
  var entries = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (String(row[1]).trim().toLowerCase() !== "approved") continue;
    var ts = row[0] instanceof Date ? Utilities.formatDate(row[0], "UTC", "yyyy-MM-dd") : String(row[0] || "");
    entries.push({ id: "row-" + (i + 1), date: ts, status: "approved",
      name: String(row[2] || ""), location: String(row[3] || ""), message: String(row[4] || "") });
  }
  return json_({ entries: entries });
}
