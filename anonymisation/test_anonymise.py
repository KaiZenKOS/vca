"""Tests of the anonymization prototype (unittest, no extra dependency).

Run:  .venv\\Scripts\\python -m unittest -v test_anonymise
The model loads once (a few seconds). Data: exemples/anticorps.json (invented).
"""
import json
import re
import socket
import unittest
from pathlib import Path
from unittest import mock

import anonymise

HERE = Path(__file__).resolve().parent


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cfg = anonymise.load_config()
        cls.anon = anonymise.Anonymiseur(cls.cfg)
        data = json.loads((HERE / "exemples" / "anticorps.json").read_text(encoding="utf-8"))
        cls.before = data["anticorps"]
        cls.after = [cls.anon.anticorps(ab)[0] for ab in cls.before]
        cls.text = "\n".join(ab[f] for ab in cls.after for f in cls.cfg["champs_texte"] if f in ab)


class Exemples(Base):
    """What must never leave the site."""

    def test_emails(self):
        self.assertNotIn("@", self.text)

    def test_telephones(self):
        self.assertIsNone(re.search(r"\+33|\b0\d(?: ?\d\d){4}\b", self.text))

    def test_matricules(self):
        self.assertIsNone(re.search(r"\bE\d{5}\b", self.text))

    def test_sites(self):
        for site in self.cfg["sites"]:
            self.assertNotIn(site.lower(), self.text.lower())

    def test_equipements(self):
        self.assertIsNone(re.search(self.cfg["regex_equipement"], self.text))

    def test_noms_complets(self):
        for name in ["Jean Dupont", "Sophie Bernard", "Paul Martin", "Marie Lefebvre"]:
            self.assertNotIn(name, self.text)

    def test_ville(self):
        self.assertNotIn("Lille", self.text)

    def test_nom_avec_initiale(self):
        # "Visa : J. Dupont."
        self.assertNotIn("Dupont", self.text)

    def test_prenom_seul(self):
        # "appeler Jean au ...", "Rappeler Paul au ..."
        self.assertIsNone(re.search(r"\b(Jean|Paul)\b", self.text))


class Lecon(Base):
    """What must stay: the technical lesson."""

    def test_lecon_gardee(self):
        for word in ["6309", "SKF 6309-2Z/C3", "graisse noire", "2,0 mm/s", "ISO 10816-7", "AB-017", "soude chaude",
                     "11,2 m³/min", "1,8 %", "avis Q3"]:
            self.assertIn(word, self.text)

    def test_champs_structures_inchanges(self):
        for before, after in zip(self.before, self.after):
            for key, value in before.items():
                if key not in self.cfg["champs_texte"]:
                    self.assertEqual(after[key], value)

    def test_trace_de_l_anonymisation(self):
        for ab in self.after:
            self.assertTrue(ab["anonymisation"]["outil"].startswith("Presidio "))
            self.assertEqual(ab["anonymisation"]["statut"], "à relire par un humain avant le partage")


class Cas(Base):
    """Targeted cases."""

    def test_email_interne(self):
        after, _ = self.anon.texte("Écrire à j.dupont@usine.local pour la suite.")
        self.assertNotIn("@", after)

    def test_normes_et_pieces_intactes(self):
        text = "Zone A de l'ISO 10816-7, exigence API 610, roulement 6309-2Z/C3, anticorps AB-017."
        self.assertEqual(self.anon.texte(text)[0], text)

    def test_tag_en_minuscules_intact(self):
        text = "Voir le plan de graissage page 12, le mot de-12 n'est pas un tag."
        self.assertEqual(self.anon.texte(text)[0], text)

    def test_aucun_appel_reseau(self):
        # Every socket is forbidden during the analysis: the text cannot leave the machine.
        attempts = []

        def refuse(*args, **kwargs):
            attempts.append(args[:2])
            raise OSError("réseau interdit pendant le test")

        with mock.patch.object(socket.socket, "connect", refuse), mock.patch.object(socket, "create_connection", refuse), \
                mock.patch.object(socket, "getaddrinfo", refuse):
            after, _ = self.anon.texte("Écrire à jean.dupont@hainaut.example.com ou appeler le 06 12 34 56 78.")
        self.assertEqual(attempts, [])
        self.assertEqual(after, "Écrire à <E-MAIL> ou appeler le <TÉLÉPHONE>.")


class Limites(Base):
    """Known limits, seen on this prototype. They are expected failures: if the model gets
    better, unittest reports an "unexpected success". Never hide them by changing the examples."""

    @unittest.expectedFailure
    def test_nom_en_minuscules(self):
        # Quick notes are often in lower case. The French model misses the name.
        self.assertNotIn("dupont", self.anon.texte("vu avec dupont ce matin")[0])

    @unittest.expectedFailure
    def test_mot_courant_en_debut_de_phrase(self):
        # The model tags "Rebuts" (start of a sentence) as a proper noun: over-masking.
        # Privacy is safe, but the lesson loses a word. The human review sees it.
        self.assertIn("Rebuts ramenés", self.text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
