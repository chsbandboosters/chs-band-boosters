const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const outDir = path.join(__dirname, "..", "forms");
const logoPath = path.join(__dirname, "..", "images", "central-mark.png");
const ink = rgb(0.07, 0.07, 0.07);
const line = rgb(0.25, 0.25, 0.25);
const muted = rgb(0.35, 0.35, 0.35);
const LEFT = 48;
const RIGHT = 564;
const WIDTH = RIGHT - LEFT;
const FOOT = 40;

const MARCH = "March means the annual meeting in March, when officers are elected. It is not a regular monthly meeting.";

async function start(title) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const form = pdf.getForm();
  const ctx = { pdf, page, font, bold, form, title, y: 748 };
  if (fs.existsSync(logoPath)) {
    const logo = await pdf.embedPng(fs.readFileSync(logoPath));
    const w = 42;
    const h = w * (logo.height / logo.width);
    page.drawImage(logo, { x: (612 - w) / 2, y: ctx.y - h, width: w, height: h });
    ctx.y -= h + 6;
  }
  center(ctx, "CHS Band Boosters", 13, bold);
  ctx.y -= 12;
  center(ctx, "Central High School  ·  St. Joseph, Missouri", 9, font);
  ctx.y -= 16;
  center(ctx, title, 15, bold);
  ctx.y -= 4;
  page.drawLine({ start: { x: LEFT, y: ctx.y }, end: { x: RIGHT, y: ctx.y }, thickness: 1.2, color: ink });
  ctx.y -= 18;
  return ctx;
}

function center(ctx, words, size, font) {
  const width = font.widthOfTextAtSize(words, size);
  ctx.page.drawText(words, { x: (612 - width) / 2, y: ctx.y, size: size, font: font, color: ink });
}

function label(ctx, words, x, y, size) {
  ctx.page.drawText(words, { x: x, y: y, size: size || 10, font: ctx.bold, color: ink });
}

function note(ctx, words, x, y) {
  ctx.page.drawText(words, { x: x, y: y, size: 8, font: ctx.font, color: muted });
}

function text(ctx, name, x, y, w, h, cap, size) {
  const fontSize = size || 11;
  const field = ctx.form.createTextField(name);
  field.addToPage(ctx.page, {
    x: x,
    y: y,
    width: w,
    height: h,
    borderWidth: 0.8,
    borderColor: line,
    backgroundColor: rgb(1, 1, 1)
  });
  field.setFontSize(fontSize);
  field.setMaxLength(cap || 80);
  return field;
}

function area(ctx, name, x, y, w, h, cap) {
  const field = ctx.form.createTextField(name);
  field.addToPage(ctx.page, {
    x: x,
    y: y,
    width: w,
    height: h,
    borderWidth: 0.8,
    borderColor: line,
    backgroundColor: rgb(1, 1, 1)
  });
  field.enableMultiline();
  field.setFontSize(10);
  field.setMaxLength(cap || 500);
  return field;
}

function check(ctx, name, x, y) {
  const field = ctx.form.createCheckBox(name);
  field.addToPage(ctx.page, { x: x, y: y, width: 11, height: 11, borderWidth: 1, borderColor: ink });
  return field;
}

function newPage(ctx, heading) {
  ctx.page = ctx.pdf.addPage([612, 792]);
  ctx.y = 748;
  label(ctx, ctx.title, LEFT, ctx.y, 12);
  ctx.y -= 14;
  if (heading) {
    label(ctx, heading, LEFT, ctx.y, 11);
    ctx.y -= 14;
  }
  ctx.page.drawLine({ start: { x: LEFT, y: ctx.y }, end: { x: RIGHT, y: ctx.y }, thickness: 0.8, color: ink });
  ctx.y -= 18;
  datePair(ctx, "page-date-" + ctx.pdf.getPageCount());
  ctx.y -= 8;
}

function room(ctx, needed, heading) {
  if (ctx.y - needed < FOOT + 8) newPage(ctx, heading || "Continued");
}

function datePair(ctx, name) {
  label(ctx, "Date (MM/DD/YYYY)", LEFT, ctx.y, 10);
  note(ctx, "Example 01/11/2027. A full date such as Monday, January 11, 2027 also fits.", 200, ctx.y);
  ctx.y -= 20;
  text(ctx, name || "date", LEFT, ctx.y - 18, 280, 18, 40, 11);
  ctx.y -= 28;
}

function kindRow(ctx) {
  label(ctx, "Kind of meeting — choose one", LEFT, ctx.y, 10);
  ctx.y -= 16;
  const group = ctx.form.createRadioGroup("meeting-kind");
  [["Regular", 48], ["March", 200], ["Special", 340]].forEach(function (item) {
    group.addOptionToPage(item[0], ctx.page, { x: item[1], y: ctx.y - 1, width: 12, height: 12, borderWidth: 1, borderColor: ink });
    ctx.page.drawText(item[0], { x: item[1] + 16, y: ctx.y, size: 10, font: ctx.font, color: ink });
  });
  ctx.y -= 16;
  note(ctx, MARCH, LEFT, ctx.y);
  ctx.y -= 16;
}

function fieldRow(ctx, words, name, x, y, w, cap) {
  label(ctx, words, x, y + 16, 9);
  text(ctx, name, x, y, w, 18, cap || 60, 11);
}

function stack(ctx, words, name, h, cap, hint) {
  room(ctx, 22 + (hint ? 12 : 0) + h + 12, words);
  label(ctx, words, LEFT, ctx.y, 11);
  ctx.y -= 12;
  if (hint) {
    note(ctx, hint, LEFT, ctx.y);
    ctx.y -= 12;
  }
  ctx.y -= h;
  if (h > 24) area(ctx, name, LEFT, ctx.y, WIDTH, h, cap || 800);
  else text(ctx, name, LEFT, ctx.y, WIDTH, h, cap || 80, 11);
  ctx.y -= 12;
}

function pair(ctx, leftWords, leftName, rightWords, rightName, leftCap, rightCap) {
  room(ctx, 48);
  const gap = 16;
  const rightW = 160;
  const leftW = WIDTH - gap - rightW;
  fieldRow(ctx, leftWords, leftName, LEFT, ctx.y - 34, leftW, leftCap || 80);
  fieldRow(ctx, rightWords, rightName, LEFT + leftW + gap, ctx.y - 34, rightW, rightCap || 20);
  ctx.y -= 48;
}

function stamp(ctx) {
  const pages = ctx.pdf.getPages();
  const total = pages.length;
  pages.forEach(function (page, index) {
    const mark = ctx.title + "   ·   Page " + (index + 1) + " of " + total;
    page.drawText(mark, { x: LEFT, y: 24, size: 8, font: ctx.font, color: muted });
  });
}

async function signIn() {
  const ctx = await start("Meeting sign-in");
  datePair(ctx, "date");
  kindRow(ctx);
  label(ctx, "Sheet", LEFT, ctx.y, 10);
  text(ctx, "sheet", 90, ctx.y - 4, 36, 16, 3, 11);
  ctx.page.drawText("of", { x: 134, y: ctx.y, size: 10, font: ctx.font, color: ink });
  text(ctx, "sheets", 154, ctx.y - 4, 36, 16, 3, 11);
  note(ctx, "Use another sheet when more than 18 people sign in. This sheet is one page.", 210, ctx.y);
  ctx.y -= 28;
  label(ctx, "Name", LEFT, ctx.y, 11);
  ctx.y -= 6;
  const row = 22;
  for (let i = 1; i <= 18; i++) {
    ctx.page.drawText(String(i), { x: LEFT, y: ctx.y - 14, size: 9, font: ctx.font, color: muted });
    text(ctx, "name-" + i, 72, ctx.y - 18, WIDTH - 24, 16, 48, 11);
    ctx.y -= row;
  }
  stamp(ctx);
  return ctx.pdf;
}

async function agenda() {
  const ctx = await start("Agenda");
  datePair(ctx, "date");
  fieldRow(ctx, "Time", "time", LEFT, ctx.y - 34, 180, 20);
  fieldRow(ctx, "Location", "place", 250, ctx.y - 34, 314, 60);
  ctx.y -= 48;
  kindRow(ctx);
  const blocks = [
    ["Call to order", ["call"]],
    ["Minutes from the last meeting", ["minutes"]],
    ["Old business", ["old-1", "old-2", "old-3"]],
    ["New business", ["new-1", "new-2", "new-3"]],
    ["Announcements", ["ann-1", "ann-2", "ann-3"]],
    ["Adjourn", ["adjourn"]]
  ];
  blocks.forEach(function (block) {
    block[1].forEach(function (name, index) {
      const title = block[1].length > 1 ? block[0] + " " + (index + 1) : block[0];
      stack(ctx, title, name, 36, 240, "About 2 lines. Continue on the continuation page if it does not fit. Keep any dollar amount in the text.");
    });
  });
  newPage(ctx, "Continuation — print this page only if you used it");
  note(ctx, "Write the section name so this page can be matched to the agenda if the pages are separated.", LEFT, ctx.y);
  ctx.y -= 16;
  fieldRow(ctx, "Section continued", "continued-section", LEFT, ctx.y - 34, WIDTH, 60);
  ctx.y -= 48;
  stack(ctx, "Continued text", "continued", 360, 1500, "This page belongs to the agenda dated above.");
  stamp(ctx);
  return ctx.pdf;
}

async function notes() {
  const ctx = await start("Meeting notes");
  datePair(ctx, "date");
  fieldRow(ctx, "Started", "started", LEFT, ctx.y - 34, 120, 20);
  fieldRow(ctx, "Ended", "ended", 184, ctx.y - 34, 120, 20);
  fieldRow(ctx, "Location", "place", 320, ctx.y - 34, 244, 40);
  ctx.y -= 48;
  fieldRow(ctx, "Led by", "led", LEFT, ctx.y - 34, 240, 48);
  fieldRow(ctx, "Secretary", "secretary", 304, ctx.y - 34, 160, 48);
  fieldRow(ctx, "Number present", "present", 480, ctx.y - 34, 84, 8);
  ctx.y -= 48;
  kindRow(ctx);
  stack(ctx, "Call to order", "call", 36, 240);
  label(ctx, "Minutes from the last meeting", LEFT, ctx.y, 11);
  ctx.y -= 16;
  check(ctx, "approved-written", LEFT, ctx.y);
  ctx.page.drawText("Approved as written", { x: LEFT + 16, y: ctx.y + 1, size: 10, font: ctx.font, color: ink });
  check(ctx, "approved-corrections", 220, ctx.y);
  ctx.page.drawText("Approved with corrections", { x: 236, y: ctx.y + 1, size: 10, font: ctx.font, color: ink });
  ctx.y -= 18;
  stack(ctx, "Corrections", "corrections", 48, 400, "Leave blank if the minutes were approved as written.");
  ["Old business 1", "Old business 2", "Old business 3"].forEach(function (title, index) {
    stack(ctx, title, "old-" + (index + 1), 36, 240);
  });
  ["New business 1", "New business 2", "New business 3"].forEach(function (title, index) {
    stack(ctx, title, "new-" + (index + 1), 36, 240);
  });
  ["Announcements 1", "Announcements 2", "Announcements 3"].forEach(function (title, index) {
    stack(ctx, title, "ann-" + (index + 1), 32, 200);
  });
  stack(ctx, "Decisions, who is responsible, and due date", "decisions", 64, 500, "Write the decision, the person responsible, and the due date.");
  stack(ctx, "Adjourn", "adjourn", 28, 120);
  fieldRow(ctx, "Next meeting", "next", LEFT, ctx.y - 34, 250, 40);
  ctx.y -= 48;
  fieldRow(ctx, "Secretary signature", "secretary-sign", LEFT, ctx.y - 34, 300, 48);
  fieldRow(ctx, "Signature date (MM/DD/YYYY)", "signed-date", 364, ctx.y - 34, 200, 40);
  ctx.y -= 48;
  stamp(ctx);
  return ctx.pdf;
}

function motion(ctx, n) {
  if (n > 1) newPage(ctx, "Motion " + n + " — print this page only if you used it");
  else label(ctx, "Motion " + n, LEFT, ctx.y, 12);
  if (n === 1) ctx.y -= 16;
  stack(ctx, "Motion " + n, "vote-" + n + "-what", 72, 500, "About 4 lines. Keep any dollar amount in the text. Use the continuation page if it does not fit.");
  fieldRow(ctx, "Proposed by", "vote-" + n + "-by", LEFT, ctx.y - 34, 250, 48);
  fieldRow(ctx, "Seconded by", "vote-" + n + "-second", 314, ctx.y - 34, 250, 48);
  ctx.y -= 48;
  fieldRow(ctx, "Votes for", "vote-" + n + "-for", LEFT, ctx.y - 34, 150, 8);
  fieldRow(ctx, "Votes against", "vote-" + n + "-against", 214, ctx.y - 34, 160, 8);
  fieldRow(ctx, "Abstentions", "vote-" + n + "-abstain", 390, ctx.y - 34, 174, 8);
  ctx.y -= 48;
  fieldRow(ctx, "Result — type what the committee decided. This form does not decide pass or fail.", "vote-" + n + "-passed", LEFT, ctx.y - 34, WIDTH, 40);
  ctx.y -= 48;
  stack(ctx, "Notes", "vote-" + n + "-note", 48, 300);
}

async function votes() {
  const ctx = await start("Motions and votes");
  datePair(ctx, "date");
  kindRow(ctx);
  note(ctx, "Each motion is its own page. Print only the motion pages you used.", LEFT, ctx.y);
  ctx.y -= 14;
  motion(ctx, 1);
  motion(ctx, 2);
  motion(ctx, 3);
  newPage(ctx, "Continuation — print this page only if a motion did not fit");
  fieldRow(ctx, "Motion number", "continued-motion", LEFT, ctx.y - 34, 120, 4);
  ctx.y -= 48;
  stack(ctx, "Continued motion", "continued", 400, 1500, "Write the motion number and the date above so this page can be matched if the pages are separated.");
  stamp(ctx);
  return ctx.pdf;
}

async function treasurer() {
  const ctx = await start("Treasurer report");
  datePair(ctx, "date");
  fieldRow(ctx, "Prepared by — the person who wrote this report", "by", LEFT, ctx.y - 34, WIDTH, 48);
  ctx.y -= 48;
  fieldRow(ctx, "Report title", "title", LEFT, ctx.y - 34, WIDTH, 80);
  ctx.y -= 44;
  note(ctx, "Write the description and the dollar amount on the same line. Example amount: 12345.67", LEFT, ctx.y);
  ctx.y -= 16;
  for (let i = 1; i <= 4; i++) {
    pair(ctx, "Item " + i + " — what happened", "item-" + i + "-what", "Amount ($)", "item-" + i + "-detail", 80, 16);
  }
  for (let i = 1; i <= 2; i++) {
    pair(ctx, "Account name", "balance-" + i + "-name", "Balance ($)", "balance-" + i + "-amount", 48, 16);
  }
  stack(ctx, "Outstanding checks and notes", "note", 90, 800, "Checks that have not cleared go here.");
  fieldRow(ctx, "Treasurer signature — not the same as Prepared by", "signed", LEFT, ctx.y - 34, 300, 48);
  fieldRow(ctx, "Signature date (MM/DD/YYYY)", "signed-date", 364, ctx.y - 34, 200, 40);
  ctx.y -= 48;
  stamp(ctx);
  return ctx.pdf;
}

async function fundraiser() {
  const ctx = await start("Fundraising report");
  datePair(ctx, "date");
  fieldRow(ctx, "Prepared by", "by", LEFT, ctx.y - 34, WIDTH, 48);
  ctx.y -= 48;
  fieldRow(ctx, "Fundraiser name", "name", LEFT, ctx.y - 34, WIDTH, 80);
  ctx.y -= 46;
  label(ctx, "Financial summary", LEFT, ctx.y, 11);
  ctx.y -= 14;
  note(ctx, "On this PDF, net profit = gross revenue minus total expenses. Subtract by hand. The website does this math.", LEFT, ctx.y);
  ctx.y -= 8;
  fieldRow(ctx, "Gross revenue ($)", "came", LEFT, ctx.y - 34, 160, 16);
  fieldRow(ctx, "Total expenses ($)", "cost", 224, ctx.y - 34, 160, 16);
  fieldRow(ctx, "Net profit ($)", "left", 400, ctx.y - 34, 164, 16);
  ctx.y -= 50;
  fieldRow(ctx, "Where the profit goes", "goes", LEFT, ctx.y - 34, WIDTH, 80);
  ctx.y -= 46;
  label(ctx, "Products — optional. Leave blank for a restaurant night.", LEFT, ctx.y, 10);
  ctx.y -= 14;
  ctx.page.drawText("Product name", { x: LEFT, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  ctx.page.drawText("Selling price", { x: 330, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  ctx.page.drawText("Vendor cost", { x: 410, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  ctx.page.drawText("Qty", { x: 500, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  ctx.y -= 6;
  for (let i = 1; i <= 3; i++) {
    ctx.y -= 22;
    text(ctx, "product-" + i, LEFT, ctx.y, 270, 16, 48, 9);
    text(ctx, "price-" + i, 330, ctx.y, 72, 16, 12, 9);
    text(ctx, "vendor-" + i, 410, ctx.y, 80, 16, 12, 9);
    text(ctx, "qty-" + i, 500, ctx.y, 64, 16, 8, 9);
  }
  ctx.y -= 16;
  stack(ctx, "Note", "note", 100, 500);
  fieldRow(ctx, "Signature", "signed", LEFT, ctx.y - 34, 300, 48);
  fieldRow(ctx, "Signature date (MM/DD/YYYY)", "signed-date", 364, ctx.y - 34, 200, 40);
  stamp(ctx);
  return ctx.pdf;
}

async function save(name, pdf) {
  pdf.getForm().updateFieldAppearances(await pdf.embedFont(StandardFonts.Helvetica));
  const bytes = await pdf.save();
  fs.writeFileSync(path.join(outDir, name), bytes);
  console.log(name, pdf.getPageCount(), bytes.length);
}

(async function () {
  fs.mkdirSync(outDir, { recursive: true });
  await save("meeting-sign-in.pdf", await signIn());
  await save("agenda.pdf", await agenda());
  await save("meeting-notes.pdf", await notes());
  await save("treasurer-report.pdf", await treasurer());
  await save("fundraising-report.pdf", await fundraiser());
  await save("votes.pdf", await votes());
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
