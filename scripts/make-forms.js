const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb, PDFName, PDFString } = require("pdf-lib");

const outDir = path.join(__dirname, "..", "forms");
const logoPath = path.join(__dirname, "..", "images", "central-mark.png");
const ink = rgb(0.07, 0.07, 0.07);
const line = rgb(0.25, 0.25, 0.25);
const muted = rgb(0.35, 0.35, 0.35);
const LEFT = 48;
const RIGHT = 564;
const WIDTH = RIGHT - LEFT;
const FOOT = 56;
const CLEAR = 6;

const MARCH = "March means the annual meeting in March, when officers are elected. It is not a regular monthly meeting.";
const AGENDA_NOTE = "Each box prints 4 lines. If the text does not fit, it is not kept. Use the continuation page and write the section name. Keep any dollar amount in the text.";
const SECRETARY = "Alexandra Montgomery-Richardson";
const LONG_DATE = "Monday, January 11, 2027";
const CAKE = "White Chocolate Bundt Cakes";
const MONEY = "$12,345.67";
const FOUR = "Review quotes for band jackets.\nAsk about delivery charges.\nReport back next month.\nLimit $700.00.";

async function start(title) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const form = pdf.getForm();
  const ctx = { pdf, page, font, bold, form, title, y: 748, labels: [], fields: [], pageNote: "" };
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

function trackLabel(ctx, words, x, y, size, font) {
  ctx.labels.push({
    page: ctx.pdf.getPageCount() - 1,
    x: x,
    y: y,
    size: size,
    w: font.widthOfTextAtSize(words, size),
    words: words
  });
}

function label(ctx, words, x, y, size) {
  const use = size || 10;
  ctx.page.drawText(words, { x: x, y: y, size: use, font: ctx.bold, color: ink });
  trackLabel(ctx, words, x, y, use, ctx.bold);
}

function note(ctx, words, x, y) {
  ctx.page.drawText(words, { x: x, y: y, size: 8, font: ctx.font, color: muted });
  trackLabel(ctx, words, x, y, 8, ctx.font);
}

function access(field, words) {
  field.acroField.dict.set(PDFName.of("TU"), PDFString.of(words));
}

function maxChars(ctx, size, width, lines) {
  const inner = Math.max(8, width - 10);
  const m = ctx.font.widthOfTextAtSize("M", size);
  return Math.max(1, Math.floor(inner / m)) * lines;
}

function remember(ctx, name, x, y, w, h) {
  ctx.fields.push({ page: ctx.pdf.getPageCount() - 1, name: name, x: x, y: y, w: w, h: h });
}

function text(ctx, name, x, y, w, h, cap, size, words) {
  const fontSize = size || 11;
  const limit = cap || maxChars(ctx, fontSize, w, 1);
  let box;
  let fresh = false;
  try { box = ctx.form.getTextField(name); } catch (err) { box = null; }
  if (!box) {
    box = ctx.form.createTextField(name);
    fresh = true;
  }
  box.addToPage(ctx.page, {
    x: x, y: y, width: w, height: h,
    borderWidth: 0.8, borderColor: line, backgroundColor: rgb(1, 1, 1)
  });
  if (fresh) {
    box.setFontSize(fontSize);
    box.setMaxLength(limit);
    access(box, words || name);
  }
  remember(ctx, name, x, y, w, h);
  return box;
}

function area(ctx, name, x, y, w, h, words) {
  const size = 10;
  const lineH = size + 3.5;
  const lines = Math.max(1, Math.floor((h - 6) / lineH));
  const limit = maxChars(ctx, size, w, lines);
  let box;
  try { box = ctx.form.getTextField(name); } catch (err) { box = null; }
  if (!box) box = ctx.form.createTextField(name);
  box.addToPage(ctx.page, {
    x: x, y: y, width: w, height: h,
    borderWidth: 0.8, borderColor: line, backgroundColor: rgb(1, 1, 1)
  });
  box.enableMultiline();
  box.setFontSize(size);
  box.setMaxLength(limit);
  access(box, words || name);
  remember(ctx, name, x, y, w, h);
  box.__lines = lines;
  return box;
}

function drop(size) {
  return Math.ceil(size * 0.22) + CLEAR;
}

function newPage(ctx, heading) {
  ctx.page = ctx.pdf.addPage([612, 792]);
  ctx.y = 748;
  label(ctx, ctx.title, LEFT, ctx.y, 12);
  ctx.y -= drop(12);
  if (heading) {
    label(ctx, heading, LEFT, ctx.y, 11);
    ctx.y -= drop(11);
  }
  ctx.page.drawLine({ start: { x: LEFT, y: ctx.y }, end: { x: RIGHT, y: ctx.y }, thickness: 0.8, color: ink });
  ctx.y -= 16;
  repeatDate(ctx);
  if (ctx.pageNote) {
    note(ctx, ctx.pageNote, LEFT, ctx.y);
    ctx.y -= 14;
  }
}

function room(ctx, needed, heading) {
  if (ctx.y - needed < FOOT) newPage(ctx, heading || "Continued");
}

function datePair(ctx) {
  label(ctx, "Date (MM/DD/YYYY)", LEFT, ctx.y, 9);
  note(ctx, "Example 01/11/2027. A full date such as Monday, January 11, 2027 also fits.", 188, ctx.y);
  ctx.y -= drop(9);
  const h = 18;
  ctx.y -= h;
  text(ctx, "date", LEFT, ctx.y, 300, h, null, 11, "Meeting date, month day and year");
  ctx.y -= 10;
}

function repeatDate(ctx) {
  label(ctx, "Meeting date", LEFT, ctx.y, 9);
  ctx.y -= drop(9);
  const h = 18;
  ctx.y -= h;
  text(ctx, "date", LEFT, ctx.y, 280, h, null, 11, "Meeting date, same as page 1");
  ctx.y -= 10;
}

function kindRow(ctx) {
  label(ctx, "Kind of meeting — choose one", LEFT, ctx.y, 10);
  ctx.y -= 18;
  const group = ctx.form.createRadioGroup("meeting-kind");
  access(group, "Kind of meeting");
  [["Regular", 48], ["March", 200], ["Special", 340]].forEach(function (item) {
    group.addOptionToPage(item[0], ctx.page, { x: item[1], y: ctx.y, width: 12, height: 12, borderWidth: 1, borderColor: ink });
    ctx.page.drawText(item[0], { x: item[1] + 16, y: ctx.y + 1, size: 10, font: ctx.font, color: ink });
    trackLabel(ctx, item[0], item[1] + 16, ctx.y + 1, 10, ctx.font);
  });
  ctx.y -= 8;
  note(ctx, MARCH, LEFT, ctx.y);
  ctx.y -= 14;
}

function fieldBlock(ctx, words, name, w, cap, accessName) {
  const h = 18;
  room(ctx, drop(9) + h + 10, words);
  label(ctx, words, LEFT, ctx.y, 9);
  ctx.y -= drop(9);
  ctx.y -= h;
  text(ctx, name, LEFT, ctx.y, w, h, cap, 11, accessName || words);
  ctx.y -= 10;
}

function fieldAt(ctx, words, name, x, top, w, cap, accessName) {
  const h = 18;
  const size = 9;
  const baseline = top;
  label(ctx, words, x, baseline, size);
  const fieldY = baseline - drop(size) - h;
  text(ctx, name, x, fieldY, w, h, cap, 11, accessName || words);
  return fieldY;
}

function linesFor(h) {
  return Math.max(1, Math.floor((h - 6) / 13.5));
}

function box(ctx, words, name, h, accessName) {
  const size = words ? 10 : 0;
  const need = (words ? drop(size) : 0) + h + 8;
  room(ctx, need, words || "Continued");
  if (words) {
    label(ctx, words, LEFT, ctx.y, size);
    ctx.y -= drop(size);
  }
  ctx.y -= h;
  const field = area(ctx, name, LEFT, ctx.y, WIDTH, h, accessName || words || name);
  ctx.y -= 8;
  return field;
}

function numberedGroup(ctx, title, names) {
  const h = 64;
  room(ctx, drop(11) + 14 + drop(9) + h, title);
  label(ctx, title, LEFT, ctx.y, 11);
  ctx.y -= drop(11);
  names.forEach(function (name, index) {
    box(ctx, String(index + 1), name, h, title + " " + (index + 1));
  });
}

function stamp(ctx) {
  const pages = ctx.pdf.getPages();
  pages.forEach(function (page, index) {
    const mark = ctx.title + "   ·   Page " + (index + 1) + " of " + pages.length;
    page.drawText(mark, { x: LEFT, y: 40, size: 8, font: ctx.font, color: muted });
  });
}

function overlaps(ctx) {
  const bad = [];
  ctx.labels.forEach(function (item) {
    const cap = item.size * 0.74;
    const desc = item.size * 0.22;
    const top = item.y + cap;
    const bot = item.y - desc;
    ctx.fields.forEach(function (field) {
      if (field.page !== item.page) return;
      const fTop = field.y + field.h;
      const fBot = field.y;
      const v = Math.min(top, fTop) - Math.max(bot, fBot);
      const h = Math.min(item.x + item.w, field.x + field.w) - Math.max(item.x, field.x);
      if (v > 0.4 && h > 0.4) bad.push(item.words + " / " + field.name);
    });
  });
  return bad;
}

async function signIn() {
  const ctx = await start("Meeting sign-in");
  datePair(ctx);
  kindRow(ctx);
  label(ctx, "Sheet", LEFT, ctx.y, 9);
  const sheetY = ctx.y - drop(9) - 16;
  text(ctx, "sheet", 88, sheetY, 36, 16, 2, 11, "Sheet number");
  ctx.page.drawText("of", { x: 132, y: sheetY + 3, size: 10, font: ctx.font, color: ink });
  trackLabel(ctx, "of", 132, sheetY + 3, 10, ctx.font);
  text(ctx, "sheets", 154, sheetY, 36, 16, 2, 11, "Sheets in the set");
  note(ctx, "Use another sheet when more than 18 people sign in. This sheet is one page.", 210, ctx.y);
  ctx.y = sheetY - 12;
  label(ctx, "Name", LEFT, ctx.y, 11);
  ctx.y -= drop(11);
  for (let i = 1; i <= 18; i++) {
    const h = 16;
    room(ctx, h + 6);
    ctx.y -= h;
    ctx.page.drawText(String(i), { x: LEFT, y: ctx.y + 3, size: 9, font: ctx.font, color: muted });
    trackLabel(ctx, String(i), LEFT, ctx.y + 3, 9, ctx.font);
    text(ctx, "name-" + i, 70, ctx.y, WIDTH - 22, h, null, 10, "Name " + i);
    ctx.y -= 6;
  }
  stamp(ctx);
  ctx.form.updateFieldAppearances(ctx.font);
  return ctx;
}

async function agenda() {
  const ctx = await start("Agenda");
  ctx.pageNote = AGENDA_NOTE;
  datePair(ctx);
  const top = ctx.y;
  const timeBottom = fieldAt(ctx, "Time", "time", LEFT, top, 180, 20, "Meeting time");
  fieldAt(ctx, "Location", "place", 250, top, 314, 60, "Meeting location");
  ctx.y = timeBottom - 10;
  kindRow(ctx);
  note(ctx, AGENDA_NOTE, LEFT, ctx.y);
  ctx.y -= 14;
  box(ctx, "Call to order", "call", 64, "Call to order");
  box(ctx, "Minutes from the last meeting", "minutes", 64, "Minutes from the last meeting");
  numberedGroup(ctx, "Old business", ["old-1", "old-2", "old-3"]);
  numberedGroup(ctx, "New business", ["new-1", "new-2", "new-3"]);
  numberedGroup(ctx, "Announcements", ["ann-1", "ann-2", "ann-3"]);
  box(ctx, "Adjourn", "adjourn", 48, "Adjourn");
  newPage(ctx, "Continuation — print this page only if you used it");
  fieldBlock(ctx, "Section continued", "continued-section", WIDTH, 40, "Agenda section being continued");
  box(ctx, "Continued text", "continued", 280, "Continued agenda text");
  stamp(ctx);
  ctx.form.updateFieldAppearances(ctx.font);
  return ctx;
}

async function notes() {
  const ctx = await start("Meeting notes");
  ctx.pageNote = AGENDA_NOTE;
  datePair(ctx);
  let top = ctx.y;
  let bottom = fieldAt(ctx, "Started", "started", LEFT, top, 150, 16, "Time the meeting started");
  fieldAt(ctx, "Ended", "ended", 214, top, 150, 16, "Time the meeting ended");
  fieldAt(ctx, "Number present", "present", 380, top, 184, 6, "Number present");
  ctx.y = bottom - 10;
  fieldBlock(ctx, "Location", "place", WIDTH, 48, "Meeting location");
  fieldBlock(ctx, "Led by", "led", WIDTH, 40, "Person who led the meeting");
  const mWidth = ctx.font.widthOfTextAtSize("M", 11);
  const secretaryWidth = Math.min(WIDTH, Math.ceil(10 + mWidth * SECRETARY.length));
  fieldBlock(ctx, "Secretary", "secretary", secretaryWidth, null, "Secretary name");
  kindRow(ctx);
  note(ctx, AGENDA_NOTE, LEFT, ctx.y);
  ctx.y -= 14;
  box(ctx, "Call to order", "call", 56, "Call to order");
  label(ctx, "Minutes from the last meeting — choose one, or leave both blank", LEFT, ctx.y, 10);
  ctx.y -= 16;
  const group = ctx.form.createRadioGroup("minutes-approval");
  access(group, "Approval of the previous minutes");
  [["Approved as written", LEFT], ["Approved with corrections", 280]].forEach(function (item) {
    group.addOptionToPage(item[0], ctx.page, { x: item[1], y: ctx.y, width: 12, height: 12, borderWidth: 1, borderColor: ink });
    ctx.page.drawText(item[0], { x: item[1] + 16, y: ctx.y + 1, size: 10, font: ctx.font, color: ink });
    trackLabel(ctx, item[0], item[1] + 16, ctx.y + 1, 10, ctx.font);
  });
  ctx.y -= 12;
  box(ctx, "Corrections", "corrections", 56, "Corrections to the previous minutes");
  numberedGroup(ctx, "Old business", ["old-1", "old-2", "old-3"]);
  numberedGroup(ctx, "New business", ["new-1", "new-2", "new-3"]);
  numberedGroup(ctx, "Announcements", ["ann-1", "ann-2", "ann-3"]);
  box(ctx, "Decisions, who is responsible, and due date", "decisions", 64, "Decisions, the person responsible, and the due date");
  box(ctx, "Adjourn", "adjourn", 40, "Adjourn");
  fieldBlock(ctx, "Next meeting", "next", WIDTH, 40, "Next meeting");
  top = ctx.y;
  bottom = fieldAt(ctx, "Secretary signature", "secretary-sign", LEFT, top, 300, 40, "Secretary signature");
  fieldAt(ctx, "Signature date (MM/DD/YYYY)", "signed-date", 364, top, 200, 32, "Secretary signature date");
  ctx.y = bottom - 8;
  stamp(ctx);
  ctx.form.updateFieldAppearances(ctx.font);
  return ctx;
}

function motion(ctx, n) {
  if (n > 1) newPage(ctx, "Print this page only if you used it");
  label(ctx, "Motion " + n, LEFT, ctx.y, 12);
  ctx.y -= drop(12);
  note(ctx, "The box keeps only the lines that fit. Use the continuation page for the rest, and write this motion number on it.", LEFT, ctx.y);
  ctx.y -= 14;
  box(ctx, "", "vote-" + n + "-what", 78, "Motion " + n);
  let top = ctx.y;
  let bottom = fieldAt(ctx, "Proposed by", "vote-" + n + "-by", LEFT, top, 250, 40, "Motion " + n + " proposed by");
  fieldAt(ctx, "Seconded by", "vote-" + n + "-second", 314, top, 250, 40, "Motion " + n + " seconded by");
  ctx.y = bottom - 8;
  top = ctx.y;
  bottom = fieldAt(ctx, "Votes for", "vote-" + n + "-for", LEFT, top, 160, 6, "Motion " + n + " votes for");
  fieldAt(ctx, "Votes against", "vote-" + n + "-against", 224, top, 160, 6, "Motion " + n + " votes against");
  fieldAt(ctx, "Abstentions", "vote-" + n + "-abstain", 400, top, 164, 6, "Motion " + n + " abstentions");
  ctx.y = bottom - 8;
  fieldBlock(ctx, "Result — type what the committee decided. This form does not decide pass or fail.", "vote-" + n + "-passed", WIDTH, 40, "Motion " + n + " result");
  box(ctx, "Notes", "vote-" + n + "-note", 56, "Motion " + n + " notes");
}

async function votes() {
  const ctx = await start("Motions and votes");
  datePair(ctx);
  kindRow(ctx);
  note(ctx, "Each motion is its own page. Print only the motion pages you used.", LEFT, ctx.y);
  ctx.y -= 14;
  motion(ctx, 1);
  motion(ctx, 2);
  motion(ctx, 3);
  newPage(ctx, "Continuation — print this page only if a motion did not fit");
  fieldBlock(ctx, "Motion number", "continued-motion", 120, 2, "Motion number being continued");
  box(ctx, "Continued motion", "continued", 300, "Continued motion text");
  stamp(ctx);
  ctx.form.updateFieldAppearances(ctx.font);
  return ctx;
}

async function treasurer() {
  const ctx = await start("Treasurer report");
  datePair(ctx);
  fieldBlock(ctx, "Prepared by — the person who wrote this report", "by", WIDTH, 40, "Prepared by");
  fieldBlock(ctx, "Report title", "title", WIDTH, 60, "Report title");
  note(ctx, "Description and amount are on the same line. Example amount: $12,345.67", LEFT, ctx.y);
  ctx.y -= 14;
  for (let i = 1; i <= 4; i++) {
    const top = ctx.y;
    const leftW = 340;
    const bottom = fieldAt(ctx, "Item " + i + " — what happened", "item-" + i + "-what", LEFT, top, leftW, 60, "Item " + i + " description");
    fieldAt(ctx, "Amount ($)", "item-" + i + "-detail", LEFT + leftW + 16, top, WIDTH - leftW - 16, 14, "Item " + i + " amount");
    ctx.y = bottom - 8;
  }
  for (let i = 1; i <= 2; i++) {
    const top = ctx.y;
    const leftW = 340;
    const bottom = fieldAt(ctx, "Account name", "balance-" + i + "-name", LEFT, top, leftW, 36, "Account name " + i);
    fieldAt(ctx, "Balance ($)", "balance-" + i + "-amount", LEFT + leftW + 16, top, WIDTH - leftW - 16, 14, "Balance " + i);
    ctx.y = bottom - 8;
  }
  box(ctx, "Outstanding checks and notes", "note", 70, "Outstanding checks and notes");
  const top = ctx.y;
  const bottom = fieldAt(ctx, "Treasurer signature — not the same as Prepared by", "signed", LEFT, top, 300, 40, "Treasurer signature");
  fieldAt(ctx, "Signature date (MM/DD/YYYY)", "signed-date", 364, top, 200, 32, "Treasurer signature date");
  ctx.y = bottom - 8;
  stamp(ctx);
  ctx.form.updateFieldAppearances(ctx.font);
  return ctx;
}

async function fundraiser() {
  const ctx = await start("Fundraising report");
  datePair(ctx);
  fieldBlock(ctx, "Prepared by", "by", WIDTH, 40, "Prepared by");
  fieldBlock(ctx, "Fundraiser name", "name", WIDTH, 60, "Fundraiser name");
  label(ctx, "Financial summary", LEFT, ctx.y, 11);
  ctx.y -= drop(11);
  note(ctx, "On this PDF, net profit = gross revenue minus total expenses. Subtract by hand. The website does this math.", LEFT, ctx.y);
  ctx.y -= 12;
  const top = ctx.y;
  const bottom = fieldAt(ctx, "Gross revenue ($)", "came", LEFT, top, 160, 14, "Gross revenue");
  fieldAt(ctx, "Total expenses ($)", "cost", 224, top, 160, 14, "Total expenses");
  fieldAt(ctx, "Net profit ($)", "left", 400, top, 164, 14, "Net profit, subtract by hand");
  ctx.y = bottom - 8;
  fieldBlock(ctx, "Where the profit goes", "goes", WIDTH, 60, "Where the profit goes");
  label(ctx, "Products — optional. Leave blank for a restaurant night.", LEFT, ctx.y, 10);
  ctx.y -= drop(10);
  ctx.page.drawText("Product name", { x: LEFT, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  trackLabel(ctx, "Product name", LEFT, ctx.y, 8, ctx.bold);
  ctx.page.drawText("Selling price", { x: 330, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  trackLabel(ctx, "Selling price", 330, ctx.y, 8, ctx.bold);
  ctx.page.drawText("Vendor cost", { x: 418, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  trackLabel(ctx, "Vendor cost", 418, ctx.y, 8, ctx.bold);
  ctx.page.drawText("Qty", { x: 510, y: ctx.y, size: 8, font: ctx.bold, color: muted });
  trackLabel(ctx, "Qty", 510, ctx.y, 8, ctx.bold);
  ctx.y -= drop(8);
  for (let i = 1; i <= 3; i++) {
    const h = 16;
    ctx.y -= h;
    text(ctx, "product-" + i, LEFT, ctx.y, 270, h, null, 9, "Product " + i + " name");
    text(ctx, "price-" + i, 330, ctx.y, 76, h, 12, 9, "Product " + i + " selling price");
    text(ctx, "vendor-" + i, 418, ctx.y, 80, h, 12, 9, "Product " + i + " vendor cost");
    text(ctx, "qty-" + i, 510, ctx.y, 54, h, 6, 9, "Product " + i + " quantity");
    ctx.y -= 8;
  }
  ctx.y -= 8;
  box(ctx, "Note", "note", 64, "Fundraising note");
  const signTop = ctx.y;
  const signBottom = fieldAt(ctx, "Signature", "signed", LEFT, signTop, 300, 40, "Signature");
  fieldAt(ctx, "Signature date (MM/DD/YYYY)", "signed-date", 364, signTop, 200, 32, "Signature date");
  ctx.y = signBottom - 8;
  stamp(ctx);
  ctx.form.updateFieldAppearances(ctx.font);
  return ctx;
}

function wraps(ctx, value, size, width) {
  const inner = width - 10;
  let lines = 0;
  String(value).split("\n").forEach(function (row) {
    if (!row) { lines += 1; return; }
    const words = row.split(" ");
    let line = "";
    words.forEach(function (word) {
      const next = line ? line + " " + word : word;
      if (line && ctx.font.widthOfTextAtSize(next, size) > inner) {
        lines += 1;
        line = word;
      } else line = next;
    });
    if (line) lines += 1;
  });
  return lines;
}

function check(ctx, file) {
  const bad = overlaps(ctx);
  if (bad.length) throw new Error(file + " labels covered: " + bad.slice(0, 8).join("; "));
  ctx.fields.forEach(function (field) {
    if (field.y < 52) throw new Error(file + " " + field.name + " is inside the footer");
  });
  const pages = ctx.pdf.getPages();
  if (pages.some(function (page) { const size = page.getSize(); return size.width !== 612 || size.height !== 792; })) {
    throw new Error(file + " is not US Letter");
  }
}

function assertFits(ctx, name, value, size) {
  const field = ctx.fields.filter(function (item) { return item.name === name; })[0];
  const box = ctx.form.getTextField(name);
  const lines = wraps(ctx, value, size, field.w);
  const heightLines = Math.max(1, Math.floor((field.h - 6) / (size + 3.5)));
  if (value.length > box.getMaxLength()) throw new Error(name + " max " + box.getMaxLength() + " rejects " + value);
  if (lines > heightLines) throw new Error(name + " prints " + heightLines + " lines but needs " + lines);
  const widest = String(value).split("\n").reduce(function (max, row) {
    return Math.max(max, ctx.font.widthOfTextAtSize(row, size));
  }, 0);
  if (lines === 1 && widest > field.w - 8) throw new Error(name + " clips " + value);
}

async function save(name, built) {
  check(built, name);
  const bytes = await built.pdf.save();
  fs.writeFileSync(path.join(outDir, name), bytes);
  const again = await PDFDocument.load(bytes);
  console.log(name, again.getPageCount(), bytes.length);
  return again;
}

(async function () {
  fs.mkdirSync(outDir, { recursive: true });
  const sign = await signIn();
  assertFits(sign, "date", LONG_DATE, 11);
  assertFits(sign, "name-1", SECRETARY, 10);
  await save("meeting-sign-in.pdf", sign);

  const agendaForm = await agenda();
  assertFits(agendaForm, "date", LONG_DATE, 11);
  assertFits(agendaForm, "old-1", FOUR, 10);
  const agendaDate = agendaForm.fields.filter(function (item) { return item.name === "date"; });
  if (agendaDate.length < 2) throw new Error("Agenda does not reuse the meeting date");
  await save("agenda.pdf", agendaForm);

  const noteForm = await notes();
  assertFits(noteForm, "old-1", FOUR, 10);
  assertFits(noteForm, "secretary", SECRETARY, 11);
  assertFits(noteForm, "signed-date", LONG_DATE, 11);
  if (noteForm.form.getField("minutes-approval").constructor.name !== "PDFRadioGroup") throw new Error("Approval is not one choice");
  await save("meeting-notes.pdf", noteForm);

  const money = await treasurer();
  if (money.pdf.getPageCount() !== 1) throw new Error("Treasurer report is not one page");
  assertFits(money, "item-1-detail", MONEY, 11);
  assertFits(money, "by", SECRETARY, 11);
  const noteField = money.form.getTextField("note");
  const noteBox = money.fields.filter(function (item) { return item.name === "note"; })[0];
  const noteLines = Math.max(1, Math.floor((noteBox.h - 6) / 13.5));
  if (noteField.getMaxLength() > maxChars(money, 10, noteBox.w, noteLines)) throw new Error("Treasurer note accepts hidden text");
  await save("treasurer-report.pdf", money);

  const fund = await fundraiser();
  if (fund.pdf.getPageCount() !== 1) throw new Error("Fundraising report is not one page");
  assertFits(fund, "product-1", CAKE, 9);
  assertFits(fund, "came", MONEY, 11);
  assertFits(fund, "signed", SECRETARY, 11);
  const fundNote = fund.fields.filter(function (item) { return item.name === "note"; })[0];
  const fundLines = Math.max(1, Math.floor((fundNote.h - 6) / 13.5));
  if (fund.form.getTextField("note").getMaxLength() > maxChars(fund, 10, fundNote.w, fundLines)) throw new Error("Fundraising note accepts hidden text");
  await save("fundraising-report.pdf", fund);

  const voteForm = await votes();
  assertFits(voteForm, "vote-1-what", FOUR, 10);
  const motionBox = voteForm.fields.filter(function (item) { return item.name === "vote-1-what"; })[0];
  const motionLines = Math.max(1, Math.floor((motionBox.h - 6) / 13.5));
  const motionMax = voteForm.form.getTextField("vote-1-what").getMaxLength();
  if (motionMax > maxChars(voteForm, 10, motionBox.w, motionLines)) throw new Error("Motion box accepts hidden text");
  if (!voteForm.form.getTextField("continued")) throw new Error("Motion continuation is missing");
  const voteDate = voteForm.fields.filter(function (item) { return item.name === "date"; });
  if (voteDate.length < 2) throw new Error("Votes do not reuse the meeting date");
  await save("votes.pdf", voteForm);

  const filled = await PDFDocument.load(fs.readFileSync(path.join(outDir, "agenda.pdf")));
  const form = filled.getForm();
  form.getTextField("date").setText(LONG_DATE);
  form.getTextField("old-1").setText(FOUR);
  const reopened = await PDFDocument.load(await filled.save());
  if (reopened.getForm().getTextField("old-1").getText() !== FOUR) throw new Error("Agenda text did not reopen");
  if (reopened.getForm().getTextField("date").getText() !== LONG_DATE) throw new Error("Date did not reopen");
  const notesPdf = await PDFDocument.load(fs.readFileSync(path.join(outDir, "meeting-notes.pdf")));
  const notesForm = notesPdf.getForm();
  notesForm.getTextField("old-1").setText(FOUR);
  notesForm.getTextField("secretary").setText(SECRETARY);
  notesForm.getTextField("signed-date").setText("01/11/2027");
  const notesAgain = await PDFDocument.load(await notesPdf.save());
  if (notesAgain.getForm().getTextField("old-1").getText() !== FOUR) throw new Error("Notes text did not reopen");
  if (notesAgain.getForm().getTextField("secretary").getText() !== SECRETARY) throw new Error("Secretary name did not reopen");
  const fundPdf = await PDFDocument.load(fs.readFileSync(path.join(outDir, "fundraising-report.pdf")));
  fundPdf.getForm().getTextField("product-1").setText(CAKE);
  fundPdf.getForm().getTextField("came").setText(MONEY);
  const fundAgain = await PDFDocument.load(await fundPdf.save());
  if (fundAgain.getForm().getTextField("product-1").getText() !== CAKE) throw new Error("Product name did not reopen");
  if (fundAgain.getForm().getTextField("came").getText() !== MONEY) throw new Error("Amount did not reopen");
  console.log("reopen ok");
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
