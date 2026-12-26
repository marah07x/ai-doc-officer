import pytesseract
from pdf2image import convert_from_path
from PIL import ImageOps


def read(image):
    data = pytesseract.image_to_data(image, lang="ara+eng", output_type=pytesseract.Output.DICT)
    scores = [float(c) for c, w in zip(data["conf"], data["text"]) if w.strip() and float(c) >= 0]
    text = pytesseract.image_to_string(image, lang="ara+eng")
    return text, sum(scores) / len(scores) if scores else 0.0


def ocr_page(path, number):
    page = convert_from_path(path, dpi=300, first_page=number, last_page=number)[0]
    clean = ImageOps.autocontrast(page.convert("L"))
    text, confidence = read(clean)
    if confidence < 60:  # second attempt: pure black and white
        other = read(clean.point(lambda x: 255 if x > 150 else 0))
        if other[1] > confidence:
            text, confidence = other
    return text, confidence
