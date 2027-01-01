"""Are the figures in an answer really in the passages it cites? Plain code, no AI.

It checks numbers, times and dates written in digits. It does not check wording or meaning.
"""
import re
import unicodedata

# Arabic-Indic digits and separators, as their usual forms
DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫٬", "01234567890123456789.,")
# documents often spell small numbers that an answer writes in digits
WORDS = {"one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6", "seven": "7",
         "eight": "8", "nine": "9", "ten": "10", "eleven": "11", "twelve": "12"}
MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august",
          "september", "october", "november", "december"]
FIGURE = re.compile(r"\d+(?:[.:]\d+)*")


def _plain(text):
    text = unicodedata.normalize("NFKC", text).translate(DIGITS)
    return re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", text)  # 84,000 is 84000


def _key(figure):
    if ":" in figure:
        hour, rest = figure.split(":", 1)
        return f"{int(hour)}:{rest}"
    if figure.count(".") == 1:
        return figure.rstrip("0").rstrip(".").lstrip("0") or "0"
    return figure.lstrip("0") or "0"


def unverified(answer, sources):
    """Figures written in the answer that none of the source texts contain."""
    known = set()
    for source in sources:
        text = _plain(source)
        for figure in FIGURE.findall(text):
            known.add(_key(figure))
            known.update(_key(part) for part in figure.split("."))  # dates like 25.11.2026
        low = text.lower()
        known.update(n for word, n in WORDS.items() if re.search(rf"\b{word}\b", low))
        # an answer may write a month by its number
        known.update(str(i) for i, month in enumerate(MONTHS, 1) if re.search(rf"\b{month}\b", low))
    answer = _plain(re.sub(r"\[[\d,\s]+\]", " ", answer))  # citation numbers
    answer = re.sub(r"(?m)^\s*\d{1,2}[.)]\s", " ", answer)  # list numbering
    missing = []
    for figure in FIGURE.findall(answer):
        parts = figure.split(".") if figure.count(".") > 1 else [figure]
        if any(_key(p) not in known for p in parts) and figure not in missing:
            missing.append(figure)
    return missing
