from .vendor.qrencoder import QRCode, QRErrorCorrectLevel


def svg(text):
    code = QRCode(None, QRErrorCorrectLevel.M)
    code.addData(text)
    code.make()
    size = code.getModuleCount()
    cells = "".join("M%d %dh1v1h-1z" % (c + 4, r + 4)
                    for r in range(size) for c in range(size) if code.isDark(r, c))
    box = size + 8
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="320" '
            'height="320" shape-rendering="crispEdges"><rect width="%d" height="%d" '
            'fill="#fff"/><path d="%s" fill="#000"/></svg>' % (box, box, box, box, cells))
