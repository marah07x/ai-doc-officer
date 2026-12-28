"""Parse training-plan workbooks and skills booklets. No database, no AI."""
import datetime
import re
import zipfile
from collections import OrderedDict

import openpyxl
from lxml import etree

# column header in the sheet -> field name
HOURS = {"عدد الساعات المتفذة": "executed", "تمرس تشاركي": "participatory",
         "تمرس خبرة": "experience", "برنامج فكرة": "fikra",
         "السلامة والصحة المهنية": "safety"}
PLANNED = {"نظري": "theory", "عملي": "practical"}
LABEL = {"theory": "نظري", "practical": "عملي", "executed": "ساعات منفذة",
         "participatory": "تمرس تشاركي", "experience": "تمرس خبرة",
         "fikra": "برنامج فكرة", "safety": "السلامة والصحة المهنية"}
DAYS = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"]


class PlanError(ValueError):
    """The workbook cannot be loaded safely."""


def clean(value):
    return " ".join(str(value).split()) if value is not None else ""


def number(cell):
    if cell.value in (None, ""):
        return 0
    if isinstance(cell.value, (int, float)):
        return cell.value
    raise PlanError(f"{cell.coordinate}: expected a number, found {cell.value!r}")


def parse_plan(path):
    book = openpyxl.load_workbook(path, data_only=True)
    if len(book.worksheets) != 1:
        raise PlanError("expected exactly one sheet")
    sheet = book.worksheets[0]

    columns, header_row, total_row, name, declared = {}, None, None, None, None
    for row in sheet.iter_rows():
        for cell in row:
            text = clean(cell.value)
            if header_row is None:
                if text in HOURS:
                    columns[HOURS[text]] = cell.column
                if text in PLANNED:
                    columns[PLANNED[text]] = cell.column
                if text in ("التاريخ", "اسم الوحدة التدريبية", "اليوم"):
                    columns[text] = cell.column
                if text.startswith("البرنامج:"):
                    name = text.split(":", 1)[1].strip()
                found = re.match(r"مدة البرنامج\s*/\s*ساعة\s*:\s*(\d+)", text)
                if found:
                    declared = int(found.group(1))
        if header_row is None and "اسم الوحدة التدريبية" in columns:
            header_row = row[0].row
        if clean(row[0].value) == "المجموع":
            total_row = row[0].row
            break
    missing = {*HOURS.values(), *PLANNED.values(), "التاريخ", "اليوم"} - set(columns)
    if header_row is None or total_row is None or missing or not name:
        raise PlanError(f"unrecognised layout (missing: {sorted(missing)})")

    entries, warnings, date, week, block = [], [], None, None, 0
    for r in range(header_row + 1, total_row):
        cell = lambda key: sheet.cell(r, columns[key])
        label = sheet.cell(r, 1).value
        if isinstance(label, int):
            if week is not None and label != week + 1:
                warnings.append(f"row {r}: week label {label} follows week {week}")
            week, block = label, block + 1
        value = cell("التاريخ").value
        if isinstance(value, datetime.datetime):
            date = value.date()
            day = clean(cell("اليوم").value)
            if day and day != DAYS[date.weekday()]:
                warnings.append(f"row {r}: {date} is not {day}")
        unit = clean(cell("اسم الوحدة التدريبية").value)
        hours = {key: number(cell(key)) for key in [*HOURS.values(), *PLANNED.values()]}
        if not unit:
            if any(hours.values()):
                raise PlanError(f"row {r}: hours without a unit name")
            continue
        if date is None:
            raise PlanError(f"row {r}: unit before the first date")
        entries.append({"row": r, "week": week, "block": block, "date": date,
                        "unit": unit, **hours})

    totals = {key: sum(e[key] for e in entries) for key in [*HOURS.values(), *PLANNED.values()]}
    for key, total in totals.items():
        stated = number(sheet.cell(total_row, columns[key]))
        if total != stated:
            raise PlanError(f"{LABEL[key]}: rows add to {total}, sheet says {stated}")
    grand = sum(totals[key] for key in HOURS.values())
    if declared is None or grand != declared:
        raise PlanError(f"hours add to {grand}, header says {declared}")

    units = OrderedDict()
    for e in entries:
        u = units.setdefault(e["unit"], {"name": e["unit"], "rows": [], "dates": [],
                                         **{key: 0 for key in totals}})
        u["rows"].append(e["row"])
        u["dates"].append(e["date"])
        for key in totals:
            u[key] += e[key]
    for u in units.values():
        planned = u["theory"] + u["practical"]
        if planned and planned != u["executed"]:
            warnings.append(f"{u['name']}: planned {planned} h, executed {u['executed']} h")

    for r in range(total_row + 1, sheet.max_row + 1):
        text = clean(sheet.cell(r, 1).value)
        if "00/00" in text.replace(" ", ""):
            warnings.append(f"row {r}: dates not filled in: {text}")

    return {"program": name, "sheet": sheet.title, "hours": grand, "totals": totals,
            "units": list(units.values()), "entries": entries, "warnings": warnings}


def hours_text(item):
    return "، ".join(f"{LABEL[k]}: {item[k]}" for k in LABEL if item.get(k))


def plan_cards(plan):
    """Short Arabic texts for search. Every number comes from the checked rows."""
    head = f"البرنامج: {plan['program']}"
    dates = [e["date"] for e in plan["entries"]]
    cards = [{"locator": f"{plan['sheet']}: ملخص",
              "text": f"{head}\nمجموع ساعات البرنامج: {plan['hours']}\n{hours_text(plan['totals'])}\n"
                      f"من {min(dates)} إلى {max(dates)}"}]
    teaching = [u for u in plan["units"] if any(u[k] for k in plan["totals"])]
    cards.append({"locator": f"{plan['sheet']}: الوحدات",
                  "text": f"{head}\nالوحدات التدريبية:\n" + "\n".join(f"- {u['name']}" for u in teaching)})
    for u in plan["units"]:
        cards.append({"locator": f"{plan['sheet']}: rows {min(u['rows'])}-{max(u['rows'])}",
                      "text": f"{head}\nالوحدة: {u['name']}\n{hours_text(u) or 'لا توجد ساعات تدريبية'}\n"
                              f"من {min(u['dates'])} إلى {max(u['dates'])}"})
    for block in sorted({e["block"] for e in plan["entries"]}):
        rows = [e for e in plan["entries"] if e["block"] == block]
        lines = [f"{e['date']} {e['unit']} ({hours_text(e) or '0'})" for e in rows]
        cards.append({"locator": f"{plan['sheet']}: rows {rows[0]['row']}-{rows[-1]['row']}",
                      "text": f"{head}\nالأسبوع {rows[0]['week']} (من {rows[0]['date']} إلى {rows[-1]['date']})\n"
                              + "\n".join(lines)})
    return cards


W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
FALLBACK = "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"


def paragraph_text(p):
    # direct runs only, so a text box anchored in a paragraph is not read twice
    parts = []
    for t in p.iter(W + "t"):
        parent = t.getparent()
        while parent.tag != W + "p":
            parent = parent.getparent()
        if parent is p:
            parts.append(t.text or "")
    return clean("".join(parts))


def parse_booklet(path):
    """Sections start at 'مفهوم X:'. Text boxes and diagrams are kept separately."""
    with zipfile.ZipFile(path) as z:
        root = etree.fromstring(z.read("word/document.xml"))
        diagrams = [etree.fromstring(z.read(n)) for n in sorted(z.namelist())
                    if re.match(r"word/diagrams/data\d+\.xml$", n)]
    for fallback in list(root.iter(FALLBACK)):
        fallback.getparent().remove(fallback)

    sections, current, boxes = [], None, []
    for p in root.iter(W + "p"):
        text = paragraph_text(p)
        if not re.search(r"\w", text.replace("_", "")) or not text.strip("ـ "):
            continue
        if any(a.tag == W + "txbxContent" for a in p.iterancestors()):
            boxes.append(text)
            continue
        found = re.match(r"مفهوم\s+([^:]{2,40}?)\s*:", text)
        if found:
            current = {"title": found.group(1).strip(), "paragraphs": []}
            sections.append(current)
        if current:
            current["paragraphs"].append(text)
    if not sections:
        raise PlanError("no sections starting with 'مفهوم ...:' were found")
    diagram = [clean(t.text) for d in diagrams for t in d.iter(A + "t") if clean(t.text)]
    return {"sections": sections, "boxes": list(dict.fromkeys(boxes)), "diagram": diagram}


def booklet_cards(booklet, limit=1000):
    cards = [{"locator": "قائمة المهارات",
              "text": "المهارات المشروحة في الوثيقة:\n" + "\n".join(f"- {s['title']}" for s in booklet["sections"])}]
    for s in booklet["sections"]:
        head, piece = f"مهارة: {s['title']}", []
        for p in s["paragraphs"]:
            if piece and len("\n".join([head, *piece, p])) > limit:
                cards.append({"locator": f"قسم: {s['title']}", "text": "\n".join([head, *piece])})
                piece = []
            piece.append(p)
        cards.append({"locator": f"قسم: {s['title']}", "text": "\n".join([head, *piece])})
    for label, lines in (("المخطط", booklet["diagram"]), ("مربعات النص", booklet["boxes"])):
        if lines:
            cards.append({"locator": label, "text": label + ":\n" + "\n".join(lines)})
    return cards
