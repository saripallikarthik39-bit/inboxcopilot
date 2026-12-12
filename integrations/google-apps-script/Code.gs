/**
 * InboxCopilot — Teammate 3: Google Apps Script Connector
 *
 * Provides zero-cost, serverless integration with Gmail and Google Sheets:
 *   1. pollUnreadGmailToInboxCopilot() — Time-driven trigger (every 1 min) that forwards
 *      new unread inbox emails to Teammate 2's `ingest-email` Supabase Edge Function.
 *   2. doPost(e) — Web App endpoint for `execute-approved-action` to:
 *        - Create real Gmail drafts (`GmailApp.createDraft`)
 *        - Log approved billing/action items to Google Sheets (`Triaged_Action_Log`)
 *
 * Script Properties required (Project Settings -> Script Properties):
 *   - INGEST_URL: https://<project-ref>.supabase.co/functions/v1/ingest-email
 *   - SUPABASE_ANON_KEY: <your-public-anon-key>
 *   - SHEET_ID: <optional-google-sheet-id> (defaults to SpreadsheetApp.getActiveSpreadsheet())
 *   - WEBHOOK_SHARED_SECRET: <optional-shared-secret>
 */

const PROCESSED_LABEL = 'InboxCopilot/Triaged';
const SHEET_TAB_NAME = 'Triaged_Action_Log';

function getConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    ingestUrl: props.getProperty('INGEST_URL') || '',
    anonKey: props.getProperty('SUPABASE_ANON_KEY') || '',
    sheetId: props.getProperty('SHEET_ID') || '',
    sharedSecret: props.getProperty('WEBHOOK_SHARED_SECRET') || '',
  };
}

function getOrCreateLabel_(name) {
  let label = GmailApp.getUserLabelByName(name);
  if (!label) {
    label = GmailApp.createLabel(name);
  }
  return label;
}

/**
 * Set up a 1-minute time-driven trigger on this function in Apps Script UI.
 */
function pollUnreadGmailToInboxCopilot() {
  const { ingestUrl, anonKey } = getConfig_();
  if (!ingestUrl) {
    throw new Error('Missing INGEST_URL in Script Properties.');
  }

  const label = getOrCreateLabel_(PROCESSED_LABEL);
  const threads = GmailApp.search('in:inbox is:unread -label:' + PROCESSED_LABEL, 0, 10);

  const ownerEmail = Session.getActiveUser().getEmail() || '';

  threads.forEach((thread) => {
    const messages = thread.getMessages();
    const latest = messages[messages.length - 1];
    if (!latest) return;

    const payload = {
      sender: latest.getFrom(),
      subject: latest.getSubject() || '(No Subject)',
      body: (latest.getPlainBody() || '').slice(0, 8000),
      owner_email: ownerEmail,
      external_message_id: latest.getId(),
    };

    const headers = { 'Content-Type': 'application/json' };
    if (anonKey) {
      headers['apikey'] = anonKey;
      if (anonKey.indexOf('eyJ') === 0) {
        headers['Authorization'] = 'Bearer ' + anonKey;
      }
    }

    const res = UrlFetchApp.fetch(ingestUrl, {
      method: 'post',
      headers: headers,
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    const code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      thread.addLabel(label);
    } else {
      Logger.log('Failed to ingest thread ' + thread.getId() + ': HTTP ' + code + ' ' + res.getContentText());
    }
  });
}

function getTargetSheet_(sheetId) {
  const spreadsheet = sheetId
    ? SpreadsheetApp.openById(sheetId)
    : SpreadsheetApp.getActiveSpreadsheet();

  if (!spreadsheet) {
    throw new Error('No active spreadsheet found. Set SHEET_ID in Script Properties or bind script to a Sheet.');
  }

  let sheet = spreadsheet.getSheetByName(SHEET_TAB_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_TAB_NAME);
    sheet.appendRow([
      'Logged At',
      'Email ID',
      'Sender',
      'Subject',
      'Urgency',
      'Category',
      'Extracted Entities (JSON)',
      'Status',
    ]);
    sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Deploy this script as a Web App (Execute as: Me, Who has access: Anyone)
 * and set its URL as GOOGLE_SHEETS_WEBHOOK_URL and/or GMAIL_DRAFT_WEBHOOK_URL
 * in Supabase Edge Function secrets.
 */
function doPost(e) {
  try {
    const config = getConfig_();
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(rawBody);

    if (config.sharedSecret && data.secret !== config.sharedSecret) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized webhook secret' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // Case 1: Create Gmail Draft (from execute-approved-action gmail step)
    if (data.to && data.subject && typeof data.body === 'string') {
      const draft = GmailApp.createDraft(data.to, data.subject, data.body);
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, action: 'gmail_draft_created', draft_id: draft.getId() })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // Case 2: Append Row to Google Sheet (from execute-approved-action google_sheets step)
    const sheet = getTargetSheet_(config.sheetId);
    sheet.appendRow([
      new Date().toISOString(),
      data.email_id || '',
      data.sender || '',
      data.subject || '',
      data.urgency_score || '',
      data.category || '',
      JSON.stringify(data.extracted_entities || {}),
      data.status || 'approved',
    ]);

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, action: 'sheet_row_appended' })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
