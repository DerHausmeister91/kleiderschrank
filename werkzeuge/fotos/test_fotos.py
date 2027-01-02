"""python -m unittest test_fotos   (braucht keine Modelle)"""
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

import fotos


def einstellungen(**eigene):
    return fotos.STANDARD | eigene


class Fotos(unittest.TestCase):
    def test_unbekannte_einstellung_und_pfad_im_namen_werden_abgelehnt(self):
        with tempfile.TemporaryDirectory() as ordner:
            datei = Path(ordner) / 'a.json'
            for inhalt in ({'bügeln': 1}, {'name': '../weg'}):
                datei.write_text(json.dumps(inhalt), encoding='utf-8')
                with self.assertRaises(ValueError):
                    fotos.lade_einstellungen(datei)

    def test_zwei_schuhe_bleiben_kruemel_nicht(self):
        alpha = np.zeros((300, 300), np.float32)
        alpha[100:200, 20:120] = alpha[100:200, 180:280] = alpha[10:15, 10:15] = 1
        sauber = fotos.saeubere_maske(alpha)
        self.assertEqual((sauber[150, 70], sauber[150, 230], sauber[12, 12]), (1, 1, 0))

    def test_leeres_bild_meldet_fehler(self):
        with self.assertRaises(ValueError):
            fotos.saeubere_maske(np.zeros((50, 50), np.float32))

    def test_muster_wird_erkannt_glatter_stoff_nicht(self):
        innen = np.ones((400, 400), np.float32)
        glatt = np.full((400, 400, 3), 120, np.uint8)
        streifen = glatt.copy()
        streifen[(np.arange(400) // 25) % 2 == 0] = (200, 40, 40)
        self.assertFalse(fotos.ist_gemustert(fotos.nach_lab(glatt), innen))
        self.assertTrue(fotos.ist_gemustert(fotos.nach_lab(streifen), innen))

    def test_knicke_glaettet_falten_aber_nicht_den_schutz(self):
        rgb = np.full((300, 300, 3), 120, np.float32)
        rgb += np.random.default_rng(1).normal(0, 2, (300, 300, 1))
        rgb[:, 99:102] = rgb[:, 199:202] = 70  # zwei gleiche Knicke, der rechte liegt im Schutz
        schutz = [[[150, 0], [299, 0], [299, 299], [150, 299]]]

        def tiefe(x, **e):
            e = einstellungen(buegeln=1, licht=0, schutz=schutz, **e)
            l = fotos.nach_lab(fotos.glaette(rgb, np.ones((300, 300), np.float32), e, False))[..., 0]
            return float(np.median(l[:, x + 20]) - np.median(l[:, x]))
        self.assertLess(tiefe(100, knicke=1), 0.3 * tiefe(100))
        self.assertAlmostEqual(tiefe(200, knicke=1), tiefe(200), delta=1)

    def test_knicke_gleicht_farbflecken_an_aber_nicht_im_schutz(self):
        rgb = np.full((300, 300, 3), 120, np.float32)
        rgb[140:160, 60:80] = rgb[140:160, 220:240] = (120, 120, 180)
        e = einstellungen(buegeln=1, knicke=1, schutz=[[[150, 0], [299, 0], [299, 299], [150, 299]]])
        b = fotos.nach_lab(fotos.glaette(rgb, np.ones((300, 300), np.float32), e, False))[..., 2]
        self.assertGreater(b[150, 70], -5)
        self.assertLess(b[150, 230], -25)

    def test_knicke_mit_schutz_ueber_dem_ganzen_teil_laesst_das_bild_heil(self):
        rgb = np.full((100, 100, 3), 120, np.float32)
        e = einstellungen(knicke=1, schutz=[[[0, 0], [99, 0], [99, 99], [0, 99]]])
        np.testing.assert_allclose(fotos.glaette(rgb, np.ones((100, 100), np.float32), e, False), rgb, atol=2)

    def test_knicke_wirkt_auch_wenn_falten_als_muster_gelten(self):
        rgb = np.full((300, 300, 3), 120, np.float32)
        rgb[:, 99:102] = 70
        alpha = np.ones((300, 300), np.float32)
        ohne, mit = (fotos.glaette(rgb, alpha, einstellungen(knicke=k), True) for k in (0, 1))
        self.assertGreater(mit[150, 100].mean(), ohne[150, 100].mean() + 20)

    def test_ergebnis_sitzt_mittig_und_fuellt_die_flaeche(self):
        alpha = np.zeros((600, 500), np.float32)
        alpha[50:450, 30:230] = 1
        bild, _ = fotos.setze_ein(np.full((600, 500, 3), 90, np.float32), alpha, einstellungen())
        ys, xs = np.where(bild[..., 3] > 128)
        self.assertEqual(bild.shape, (fotos.AUSGABE, fotos.AUSGABE, 4))
        self.assertAlmostEqual(ys.min() + ys.max(), fotos.AUSGABE, delta=4)
        self.assertAlmostEqual(xs.min() + xs.max(), fotos.AUSGABE, delta=4)
        self.assertAlmostEqual(np.ptp(ys), fotos.AUSGABE * fotos.FUELLUNG, delta=6)

    def test_paare_kommen_auf_gleiche_hoehe(self):
        paare = [[[100, 100], [300, 120]], [[100, 300], [300, 320]], [[120, 200], [280, 216]]]
        zurueck = fotos.baue_verschiebung(einstellungen(paare=paare), (400, 400))
        links, rechts = zurueck(np.array([[100.0, 110.0], [300.0, 110.0]]))
        np.testing.assert_allclose(links, [100, 100], atol=1.5)
        np.testing.assert_allclose(rechts, [300, 120], atol=1.5)

    def test_drehen_geht_im_uhrzeigersinn(self):
        zurueck = fotos.baue_verschiebung(einstellungen(drehen=90), (400, 400))
        # was im Foto oben war, liegt danach rechts
        np.testing.assert_allclose(zurueck(np.array([[300.0, 200.0]]))[0], [200, 100], atol=1e-6)


if __name__ == '__main__':
    unittest.main()
