"""A very small PDF writer for the certificate (no extra packages needed)."""

GOLD = "0.831 0.686 0.216"
CREAM = "0.961 0.945 0.902"


def _safe(text):
    # The built-in PDF fonts only have Latin letters.
    text = text.encode("latin-1", "replace").decode("latin-1")
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _width(text, bold):
    """Text width using Helvetica character widths (per 1000 units)."""
    groups = _BOLD if bold else _REGULAR
    return sum(groups.get(c, 611 if bold else 556) for c in text)


def _table(rows):
    return {char: width for chars, width in rows for char in chars}


_REGULAR = _table([(" .,:;!/I", 278), ("ijl", 222), ("ft", 278), ("r()-", 333), ("'", 191),
                   ("cksvxyzJ", 500), ("FTZ", 611), ("ABEKPSVXY", 667), ("CDHNRUw", 722),
                   ("GOQ", 778), ("m M", 833), ("W", 944)])
_REGULAR[" "] = 278
_BOLD = _table([(" .,:;/Iijl", 278), ("ft()-!", 333), ("r", 389), ("z", 500),
                ("acekJsvxy", 556), ("FLTZ", 611), ("EPSVXY", 667), ("ABCDHKNRU", 722),
                ("GOQw", 778), ("M", 833), ("m", 889), ("W", 944)])


def _line(text, y, size, color, bold=False):
    width = _width(text, bold) * size / 1000.0
    x = max((842 - width) / 2.0, 40)
    return "BT /%s %d Tf %s rg %.1f %d Td (%s) Tj ET" % (
        "F2" if bold else "F1", size, color, x, y, _safe(text))


def certificate(name, hours, shifts, issued):
    body = "\n".join([
        "0.043 0.043 0.043 rg 0 0 842 595 re f",
        "%s RG 5 w 24 24 794 547 re S" % GOLD,
        "1 w 36 36 770 523 re S",
        _line("VolunteerConnect", 490, 20, GOLD),
        _line("CERTIFICATE OF VOLUNTEERING", 435, 32, GOLD, True),
        _line("This certificate is proudly presented to", 375, 16, CREAM),
        _line(name[:50], 320, 38, GOLD, True),
        _line("for completing %s volunteer hours across %d shift(s)." % (hours, shifts),
              265, 17, CREAM),
        _line("Thank you for serving your community.", 232, 15, CREAM),
        _line("Issued on " + issued, 120, 12, CREAM),
    ]).encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(body) + body + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, obj in enumerate(objects, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + obj + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objects) + 1, xref)
    return bytes(out)
