"""Kleidungsfotos freistellen und vereinheitlichen. Bedienung: siehe ANLEITUNG.md

  python fotos.py raster     <Fotoordner> [--nur NAME] [--ausschnitt X,Y,B,H]
  python fotos.py bearbeiten <Fotoordner> [--nur NAME] [--neu]
"""
import argparse
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageDraw, ImageOps
from scipy import ndimage
from scipy.interpolate import PchipInterpolator, RBFInterpolator

try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

ARBEITSGROESSE = 2016  # längste Kante beim Bearbeiten; darauf beziehen sich alle Koordinaten
AUSGABE = 1600         # Kantenlänge des fertigen Quadrats
FUELLUNG = 0.9         # so viel davon füllt das Teil
KACHEL_DUNKEL = (213, 218, 213)  # Kachelfarbe der App im dunklen Modus
ENDUNGEN = {'.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp'}

MODELLE = {
    'freistellen.onnx': (
        'https://github.com/danielgatis/rembg/releases/download/v0.0.0/'
        'BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx',
        '5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333'),
    'ergaenzen.onnx': (
        'https://media.githubusercontent.com/media/opencv/opencv_zoo/main/'
        'models/inpainting_lama/inpainting_lama_2025jan.onnx',
        '7df918ac3921d3daf0aae1d219776cf0dc4e4935f035af81841b40adcf74fdf2'),
}

STANDARD = {
    'name': None,          # Name der fertigen Datei, sonst wie das Foto
    'weg': [],             # Flächen, die durchsichtig werden (Haken)
    'ersetzen': [],        # Flächen, die mit Stoff gefüllt werden (Bügel, Etikett)
    'kante': None,         # Oberkante des hinteren Kragens; darüber wird es durchsichtig
    'futter': None,        # Innenfutter: Glanz und Bügelschatten beruhigen
    'schutz': [],          # Flächen, die nicht gebügelt werden (Revers, Knöpfe, Taschen)
    'paare': [],           # [[links, rechts], ...] sollen spiegelgleich sitzen
    'mitte': None,         # x der Mittelachse, sonst aus den Paaren
    'punkte': [],          # [[von, nach], ...] einzelne Punkte verschieben
    'drehen': 0,           # Grad im Uhrzeigersinn
    'muster': None,        # true/false, sonst automatisch erkannt
    'buegeln': None,       # 0 bis 1, sonst 0.7 (bei Muster ohne knicke 0)
    'knicke': 0,           # 0 bis 1: auch scharfe Falten glätten, nur einfarbige Teile
    'licht': None,         # 0 bis 1, sonst 0.5 (bei Muster 0.2)
    'neutral': False,      # true bei Schwarz, Grau, Weiß: Farbstich ganz entfernen
    'helligkeit': None,    # mittlere Helligkeit 0 bis 100, sonst unverändert
    'wand_neutral': True,  # false, wenn der Hintergrund absichtlich farbig ist
    'fussel': True,
}


# ---------- Dateien und Modelle ----------

def modell(name):
    url, soll = MODELLE[name]
    pfad = Path(__file__).parent / 'modelle' / name
    if not pfad.exists():
        pfad.parent.mkdir(exist_ok=True)
        print(f'Lade {name} (einmalig, 90 bis 220 MB) ...', flush=True)
        teil = pfad.with_suffix('.teil')
        urllib.request.urlretrieve(url, teil)
        with open(teil, 'rb') as datei:
            ist = hashlib.file_digest(datei, 'sha256').hexdigest()
        if ist != soll:
            teil.unlink()
            sys.exit(f'{name}: Prüfsumme stimmt nicht, Datei verworfen.')
        teil.replace(pfad)
    ort.set_default_logger_severity(3)
    sparsam = ort.SessionOptions()  # Arbeitsspeicher nach jedem Foto wieder freigeben
    sparsam.enable_cpu_mem_arena = False
    sparsam.enable_mem_pattern = False
    return ort.InferenceSession(str(pfad), sparsam, providers=['CPUExecutionProvider'])


def lade_foto(pfad):
    bild = ImageOps.exif_transpose(Image.open(pfad)).convert('RGB')
    bild.thumbnail((ARBEITSGROESSE, ARBEITSGROESSE), Image.LANCZOS)
    return np.asarray(bild)


def lade_einstellungen(pfad):
    if not pfad.exists():
        return dict(STANDARD)
    eigene = json.loads(pfad.read_text(encoding='utf-8'))
    fremd = set(eigene) - set(STANDARD)
    if fremd:
        raise ValueError(f'{pfad.name}: unbekannte Einstellung {", ".join(sorted(fremd))}')
    name = eigene.get('name')
    if name and Path(name).name != name:
        raise ValueError(f'{pfad.name}: "name" darf kein Pfad sein')
    return STANDARD | eigene


# ---------- Rechenhilfen ----------

def weich(werte, gewicht, sigma):
    """Weichzeichnen nur innerhalb von gewicht, ohne dass der Hintergrund einfließt."""
    return (cv2.GaussianBlur(werte * gewicht, (0, 0), sigma)
            / (cv2.GaussianBlur(gewicht, (0, 0), sigma) + 1e-4))


def flaeche(form, polygone):
    maske = np.zeros(form, np.uint8)
    for polygon in polygone:
        cv2.fillPoly(maske, [np.round(polygon).astype(np.int32)], 255)
    return maske


def nach_lab(rgb):
    return cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)


def nach_rgb(lab):
    return np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB) * 255, 0, 255)


def naechste_farbe(rgb, gueltig):
    stellen = ndimage.distance_transform_edt(~gueltig, return_distances=False, return_indices=True)
    return rgb[stellen[0], stellen[1]]


# ---------- Schritte ----------

def stelle_frei(rgb, sitzung):
    a = cv2.resize(rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    a = (a - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    roh = sitzung.run(None, {sitzung.get_inputs()[0].name: a.transpose(2, 0, 1)[None].astype(np.float32)})
    maske = 1 / (1 + np.exp(-roh[-1].squeeze()))
    return np.clip(cv2.resize(maske, rgb.shape[1::-1], interpolation=cv2.INTER_CUBIC), 0, 1).astype(np.float32)


def wandabgleich(rgb, alpha):
    """Farbstich des Lichts an der Wand ablesen. Nur zur Hälfte, denn kaum eine Wand ist reinweiß."""
    nah = cv2.dilate((alpha > 0.1).astype(np.uint8), np.ones((121, 121), np.uint8)) > 0
    wand = nah & (cv2.dilate((alpha > 0.02).astype(np.uint8), np.ones((25, 25), np.uint8)) == 0)
    if wand.sum() < 2000:
        return rgb.astype(np.float32)
    farbe = np.median(rgb[wand], axis=0).astype(np.float32)
    faktor = np.clip(farbe.mean() / np.maximum(farbe, 1), 0.75, 1.33) ** 0.5
    return np.clip(rgb * faktor, 0, 255).astype(np.float32)


def ergaenze(rgb, alpha, maske, hole_sitzung):
    """Füllt maske mit Stoff aus der Umgebung."""
    gruppen, zahl = ndimage.label(cv2.dilate(maske, np.ones((121, 121), np.uint8)))
    h, b = maske.shape
    gefuellt = naechste_farbe(rgb, (alpha > 0.95) & (maske == 0))
    grund = np.where((alpha < 0.5)[..., None], gefuellt, rgb).astype(np.float32)
    for nummer in range(1, zahl + 1):
        eigene = (gruppen == nummer) & (maske > 0)
        ys, xs = np.where(eigene)
        seite = int(min(max(np.ptp(xs), np.ptp(ys)) * 1.35 + 40, h, b))
        x = int(np.clip((xs.min() + xs.max() - seite) / 2, 0, b - seite))
        y = int(np.clip((ys.min() + ys.max() - seite) / 2, 0, h - seite))
        s = np.s_[y:y + seite, x:x + seite]
        loch = eigene[s].astype(np.uint8)
        klein = cv2.resize(grund[s], (512, 512), interpolation=cv2.INTER_AREA)
        loch_klein = (cv2.resize(loch, (512, 512), interpolation=cv2.INTER_NEAREST) > 0).astype(np.float32)
        sitzung = hole_sitzung()
        ein = sitzung.get_inputs()
        neu = sitzung.run(None, {ein[0].name: (klein.transpose(2, 0, 1)[None] / 255).astype(np.float32),
                                 ein[1].name: loch_klein[None, None]})[0][0].transpose(1, 2, 0)
        neu = cv2.resize(np.clip(neu, 0, 255).astype(np.float32), (seite, seite), interpolation=cv2.INTER_CUBIC)
        rauschen = np.random.default_rng(1).normal(0, 2.2, (seite, seite)).astype(np.float32)
        neu += cv2.GaussianBlur(rauschen, (0, 0), 0.7)[..., None]
        uebergang = np.maximum(cv2.GaussianBlur(loch.astype(np.float32), (0, 0), 1.2), loch)[..., None]
        grund[s] = grund[s] * (1 - uebergang) + neu * uebergang
    return np.clip(grund, 0, 255)


def saeubere_maske(alpha):
    """Kleine Reste weg, große Stücke bleiben (ein Paar Schuhe sind zwei)."""
    zahl, nummern, werte, _ = cv2.connectedComponentsWithStats((alpha > 0.3).astype(np.uint8))
    if zahl < 2:
        raise ValueError('kein Kleidungsstück gefunden')
    groessen = werte[1:, 4]
    bleibt = np.zeros(zahl, bool)
    bleibt[1:] = groessen > groessen.max() * 0.05
    alpha = np.where(bleibt[nummern], alpha, 0).astype(np.float32)
    # etwas nach innen, damit kein heller Wandrand bleibt
    return np.clip((cv2.GaussianBlur(alpha, (0, 0), 0.8) - 0.45) / 0.5, 0, 1)


def ist_gemustert(lab, innen):
    def spanne(kanal):
        mittel = weich(kanal, innen, 3) - weich(kanal, innen, 40)
        return float(mittel[innen > 0].std())
    return spanne(lab[..., 0]) > 6 or max(spanne(lab[..., 1]), spanne(lab[..., 2])) > 3


def entferne_fussel(rgb, alpha):
    """Einzelne helle Punkte auf ruhigem Stoff. Kanten, Nähte und Knöpfe bleiben."""
    grau = rgb.mean(2)
    mitte = cv2.medianBlur(grau.astype(np.uint8), 9).astype(np.float32)
    flecken = cv2.dilate((grau - mitte > 22).astype(np.uint8), np.ones((5, 5), np.uint8))
    ruhig = cv2.GaussianBlur(mitte, (0, 0), 2)
    fenster = np.ones((25, 25), np.uint8)
    unruhe = cv2.dilate(ruhig, fenster) - cv2.erode(ruhig, fenster)
    zahl, nummern, werte, _ = cv2.connectedComponentsWithStats(flecken)
    stellen = np.arange(1, zahl)
    if not len(stellen):
        return rgb
    gut = ((werte[1:, 4] <= 120)
           & (ndimage.mean(unruhe, nummern, stellen) <= 9)
           & (ndimage.minimum(alpha, nummern, stellen) >= 0.99))
    flecken = np.isin(nummern, stellen[gut]).astype(np.uint8)
    return cv2.inpaint(rgb.astype(np.uint8), flecken, 4, cv2.INPAINT_TELEA).astype(np.float32)


def glaette(rgb, alpha, e, gemustert):
    """Licht ausgleichen, bügeln, Farbstich entfernen."""
    lab = nach_lab(rgb)
    innen = (alpha > 0.5).astype(np.float32)
    l = lab[..., 0]
    alt = l.copy()
    mittel = float(np.median(l[innen > 0]))
    licht = e['licht'] if e['licht'] is not None else (0.2 if gemustert else 0.5)
    buegeln = e['buegeln'] if e['buegeln'] is not None else (0 if gemustert and not e['knicke'] else 0.7)

    l = l - licht * (weich(l, innen, 130) - mittel)

    if e['futter']:
        f = (cv2.erode(flaeche(l.shape, [e['futter']]), np.ones((3, 3), np.uint8)) > 0).astype(np.float32)
        basis = weich(alt, f, 9)
        tiefe = np.arange(l.shape[0], dtype=np.float32)[:, None]
        ys = np.where(f.any(1))[0]
        verlauf = 3 * np.clip(1 - 2 * (tiefe - ys[0]) / max(np.ptp(ys), 1), -1, 1)
        ruhig = (np.median(l[innen > 0]) - 1 + verlauf
                 + 0.22 * (basis - weich(alt, f, 60)) + 0.4 * (alt - basis))
        rand = np.clip(cv2.GaussianBlur(f, (0, 0), 1.2), 0, 1)
        l = l * (1 - rand) + ruhig * rand

    if buegeln:
        schutz = flaeche(l.shape, e['schutz'] + ([e['futter']] if e['futter'] else []))
        # geschützte Aufdrucke dürfen bei knicke nicht auf den Stoff daneben abfärben
        stoff = innen * (schutz == 0) if e['knicke'] else innen
        schutz = cv2.GaussianBlur((schutz > 0).astype(np.float32), (0, 0), 10)
        fein = l - weich(l, stoff, 6)
        gross = weich(l, stoff, 95)
        glatt = gross + (1 - buegeln) * (l - fein - gross) + fein
        if e['knicke'] and stoff.any():
            struktur = l - weich(l, stoff, 2)
            grenze = max(2 * float(np.median(np.abs(struktur[stoff > 0]))), 0.1)
            struktur = grenze * np.tanh(struktur / grenze)  # Gewebe bleibt, hohe Knickkanten nicht
            glatt += e['knicke'] * (struktur - fein)
            for k in (1, 2):  # Falten schimmern auch farbig
                farbe = lab[..., k]
                lab[..., k] = farbe + e['knicke'] * (1 - schutz) * (weich(farbe, stoff, 95) - farbe)
        l = l * schutz + glatt * (1 - schutz)

    if e['helligkeit'] is not None:
        l = l + e['helligkeit'] - float(np.median(l[innen > 0]))
    l = np.where(l < 8, 8 * np.exp((np.minimum(l, 8) - 8) / 8), l)  # Tiefen nicht abschneiden
    lab[..., 0] = np.clip(l, 0, 100)
    if e['neutral']:
        for k in (1, 2):
            lab[..., k] = (lab[..., k] - weich(lab[..., k], innen, 40)) * 0.5
    return nach_rgb(lab.astype(np.float32))


def baue_verschiebung(e, form):
    """Liefert eine Funktion: Punkt im geraden Bild -> Punkt im Foto."""
    h, b = form
    von, nach = [], []
    if e['paare']:
        paare = np.array(e['paare'], float)
        mitte = e['mitte'] if e['mitte'] is not None else float(paare[..., 0].mean())
        for (x1, y1), (x2, y2) in paare:
            halb, y = (x2 - x1) / 2, (y1 + y2) / 2
            von += [(x1, y1), (x2, y2)]
            nach += [(mitte - halb, y), (mitte + halb, y)]
    for quelle, ziel in e['punkte']:
        von.append(quelle)
        nach.append(ziel)
    if von and len(von) < 4:
        raise ValueError('Zum Geraderücken braucht es mindestens zwei Paare')

    w = np.deg2rad(e['drehen'])
    dreh = np.array([[np.cos(w), -np.sin(w)], [np.sin(w), np.cos(w)]])
    zentrum = np.array([b / 2, h / 2])
    netz = None
    if von:
        von, nach = np.array(von, float), np.array(nach, float)
        netz = RBFInterpolator(nach, von - nach, kernel='thin_plate_spline', smoothing=5)

    def zurueck(punkte):
        punkte = (punkte - zentrum) @ dreh + zentrum
        return punkte + netz(punkte) if netz else punkte
    return zurueck


def setze_ein(rgb, alpha, e):
    """Gerade rücken und mittig in das Quadrat setzen."""
    zurueck = baue_verschiebung(e, alpha.shape)
    vor = np.dstack([rgb * alpha[..., None], alpha * 255]).astype(np.float32)

    def zeichne(bild, massstab, mx, my, groesse, schritt=20):
        g = np.arange(0, groesse + schritt, schritt, dtype=float)
        gx, gy = np.meshgrid((g - groesse / 2) / massstab + mx, (g - groesse / 2) / massstab + my)
        karte = zurueck(np.c_[gx.ravel(), gy.ravel()]).reshape(len(g), len(g), 2).astype(np.float32)
        yy, xx = np.mgrid[:groesse, :groesse].astype(np.float32) / schritt
        voll = cv2.remap(karte, xx, yy, cv2.INTER_LINEAR)
        return cv2.remap(bild, voll[..., 0], voll[..., 1], cv2.INTER_CUBIC)

    h, b = alpha.shape
    platz = int(max(h, b) * 1.3)
    probe = zeichne(alpha, 1, b / 2, h / 2, platz)
    x, y, bb, hh = cv2.boundingRect((probe > 0.1).astype(np.uint8))
    massstab = AUSGABE * FUELLUNG / max(bb, hh)
    mx = x + bb / 2 - platz / 2 + b / 2
    my = y + hh / 2 - platz / 2 + h / 2
    if massstab < 0.7:
        vor = cv2.GaussianBlur(vor, (0, 0), 0.4 / massstab)
    r = np.clip(zeichne(vor, massstab, mx, my, AUSGABE), 0, 255)
    a = r[..., 3:]
    farbe = np.where(a > 0, r[..., :3] / np.maximum(a, 1) * 255, 0)
    return np.clip(np.dstack([farbe, a]), 0, 255).round().astype(np.uint8), massstab


def bearbeite(rgb, e, freisteller, hole_ergaenzer):
    hinweise = []
    alpha = stelle_frei(rgb, freisteller)
    halb = float(((alpha > 0.15) & (alpha < 0.85)).sum() / max((alpha > 0.5).sum(), 1))
    if halb > 0.03:
        hinweise.append('Umriss unsicher')
    rand = np.concatenate([alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1]])
    if (rand > 0.5).any():
        hinweise.append('Teil am Bildrand abgeschnitten')
    vordergrund = alpha > 0.5
    ring = (cv2.dilate(vordergrund.astype(np.uint8), np.ones((61, 61), np.uint8)) > 0) & (alpha < 0.02)
    if vordergrund.any() and ring.any():
        abstand = np.linalg.norm(np.median(nach_lab(rgb)[vordergrund], 0) - np.median(nach_lab(rgb)[ring], 0))
        if abstand < 15:
            hinweise.append('kaum Kontrast zur Wand')

    bild = wandabgleich(rgb, alpha) if e['wand_neutral'] else rgb.astype(np.float32)

    alpha[flaeche(alpha.shape, e['weg']) > 0] = 0
    if e['ersetzen']:
        loch = cv2.dilate(flaeche(alpha.shape, e['ersetzen']), np.ones((7, 7), np.uint8))
        deckend = alpha.copy()
        deckend[loch > 0] = 1
        if e['kante']:
            k = np.array(e['kante'], float)
            k = k[k[:, 0].argsort()]
            xs = np.arange(alpha.shape[1])
            bereich = (xs >= k[0, 0]) & (xs <= k[-1, 0])
            linie = np.where(bereich, PchipInterpolator(k[:, 0], k[:, 1])(xs), 0)
            stufe = np.clip(np.arange(alpha.shape[0])[:, None] - linie + 0.5, 0, 1)
            deckend = np.where((loch > 0) & bereich, stufe, deckend).astype(np.float32)
        alpha = deckend
        bild = ergaenze(bild, alpha, loch, hole_ergaenzer)

    alpha = saeubere_maske(alpha)
    kern = cv2.erode((alpha > 0.98).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    bild = naechste_farbe(bild, kern)  # Randfarbe von innen, gegen Farbsaum der Wand

    innen = (alpha > 0.9).astype(np.float32)
    gemustert = e['muster'] if e['muster'] is not None else ist_gemustert(nach_lab(bild), innen)
    if gemustert and e['muster'] is None:
        hinweise.append('Muster vermutet' + ('' if e['buegeln'] or e['knicke'] else ', nicht gebügelt'))
    if e['fussel'] and not gemustert:
        bild = entferne_fussel(bild, alpha)
    bild = glaette(bild, alpha, e, gemustert)
    fertig, massstab = setze_ein(bild, alpha, e)
    if massstab > 2:
        hinweise.append('Teil zu klein fotografiert, wird unscharf')
    return fertig, hinweise


# ---------- Ausgabe ----------

def auf_farbe(rgba, farbe):
    a = rgba[..., 3:] / 255
    return (rgba[..., :3] * a + np.array(farbe) * (1 - a)).round().astype(np.uint8)


def vergleich(rgb, rgba):
    original = ImageOps.pad(Image.fromarray(rgb), (900, 900), color=(255, 255, 255))
    blatt = Image.new('RGB', (2700, 900))
    blatt.paste(original, (0, 0))
    for stelle, farbe in enumerate([(255, 255, 255), KACHEL_DUNKEL], 1):
        blatt.paste(Image.fromarray(auf_farbe(rgba, farbe)).resize((900, 900), Image.LANCZOS), (900 * stelle, 0))
    return blatt


def raster(rgb, ausschnitt=None):
    """Foto mit Koordinatennetz, zum Ablesen der Punkte."""
    h, b = rgb.shape[:2]
    x0, y0, bb, hh = ausschnitt or (0, 0, b, h)
    x0, y0 = max(x0, 0), max(y0, 0)
    teil = Image.fromarray(rgb[y0:y0 + hh, x0:x0 + bb])
    if not teil.width or not teil.height:
        raise ValueError('Ausschnitt liegt außerhalb des Bildes')
    zoom = 1500 / max(teil.size)
    schritt = 100 if max(teil.size) > 900 else 50 if max(teil.size) > 400 else 20
    bild = teil.resize((round(teil.width * zoom), round(teil.height * zoom)), Image.LANCZOS)
    stift = ImageDraw.Draw(bild)
    for x in range(-(-x0 // schritt) * schritt, x0 + teil.width, schritt):
        stift.line([((x - x0) * zoom, 0), ((x - x0) * zoom, bild.height)], fill=(255, 0, 160))
        stift.text(((x - x0) * zoom + 2, 2), str(x), fill=(255, 0, 160), font_size=16)
    for y in range(-(-y0 // schritt) * schritt, y0 + teil.height, schritt):
        stift.line([(0, (y - y0) * zoom), (bild.width, (y - y0) * zoom)], fill=(0, 150, 255))
        stift.text((2, (y - y0) * zoom + 2), str(y), fill=(0, 150, 255), font_size=16)
    return bild


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('befehl', choices=['raster', 'bearbeiten'])
    p.add_argument('ordner', type=Path)
    p.add_argument('--nur', help='nur dieses Foto (Dateiname ohne Endung)')
    p.add_argument('--neu', action='store_true', help='auch schon fertige Teile neu berechnen')
    p.add_argument('--ausschnitt', type=lambda t: [int(z) for z in t.split(',')], help='X,Y,Breite,Höhe')
    a = p.parse_args()
    if a.ausschnitt and len(a.ausschnitt) != 4:
        p.error('--ausschnitt braucht vier Zahlen: X,Y,Breite,Höhe')

    quelle = a.ordner / '1-original'
    if not quelle.is_dir():
        sys.exit(f'Ordner fehlt: {quelle}')
    fotos = sorted(f for f in quelle.iterdir() if f.suffix.lower() in ENDUNGEN and (not a.nur or f.stem == a.nur))
    if not fotos:
        sys.exit('Keine passenden Fotos gefunden.')
    fertig, pruefen, einstellungen = (a.ordner / n for n in ('2-fertig', '3-pruefen', 'einstellungen'))
    for ordner in (fertig, pruefen, einstellungen):
        ordner.mkdir(exist_ok=True)

    freisteller, ergaenzer = None, None

    def hole_ergaenzer():
        nonlocal ergaenzer
        ergaenzer = ergaenzer or modell('ergaenzen.onnx')
        return ergaenzer

    fehler, namen = 0, {}
    for foto in fotos:
        try:
            if a.befehl == 'raster':
                ziel = pruefen / f'{foto.stem}-raster.jpg'
                raster(lade_foto(foto), a.ausschnitt).save(ziel, quality=88)
                print(ziel)
                continue
            datei = einstellungen / f'{foto.stem}.json'
            e = lade_einstellungen(datei)
            name = e['name'] or foto.stem
            if name.lower() in namen:
                raise ValueError(f'Name "{name}" ist schon für {namen[name.lower()]} vergeben')
            namen[name.lower()] = foto.name
            ziel = fertig / f'{name}.png'
            stand = max(f.stat().st_mtime for f in (foto, datei) if f.exists())
            if ziel.exists() and ziel.stat().st_mtime > stand and not a.neu:
                print(f'{foto.name}: schon fertig')
                continue
            freisteller = freisteller or modell('freistellen.onnx')
            rgb = lade_foto(foto)
            rgba, hinweise = bearbeite(rgb, e, freisteller, hole_ergaenzer)
            Image.fromarray(rgba).save(ziel)
            vergleich(rgb, rgba).save(pruefen / f'{name}-vergleich.jpg', quality=90)
            print(f'{foto.name} -> {ziel.name}' + (f'  PRÜFEN: {"; ".join(hinweise)}' if hinweise else ''), flush=True)
        except Exception as grund:  # ein kaputtes Foto soll die anderen nicht aufhalten
            fehler += 1
            print(f'{foto.name}: FEHLER: {grund}', file=sys.stderr, flush=True)
    sys.exit(1 if fehler else 0)


if __name__ == '__main__':
    main()
