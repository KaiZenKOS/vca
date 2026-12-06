"""SYNESIS - anonymisation du texte des anticorps avec Presidio (prototype hors ligne).

Lit des anticorps en JSON. Anonymise seulement les champs de texte libre (config.json,
"champs_texte" : cause, action, note, resultat). Les champs structurés passent sans changement.
Écrit le JSON anonymisé (ce qui serait partagé) et affiche une revue avant / après pour
l'humain qui valide le partage.

Prototype : pas branché à la démo. Il tourne sur le site ; le texte ne quitte pas la machine.

Usage :
    python anonymise.py exemples/anticorps.json            # revue + exemples/anticorps.anonymise.json
    python anonymise.py exemples/anticorps.json -o sortie.json
    python anonymise.py --texte "Jean Dupont a changé le roulement de P-104."
"""
from __future__ import annotations

import argparse
import json
import logging
import re
import sys
from importlib.metadata import version
from pathlib import Path

import tldextract
from presidio_analyzer import AnalyzerEngine, Pattern, PatternRecognizer, RecognizerRegistry
from presidio_analyzer.nlp_engine import NlpEngineProvider
from presidio_analyzer.predefined_recognizers import EmailRecognizer, PhoneRecognizer, SpacyRecognizer
from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import OperatorConfig

HERE = Path(__file__).resolve().parent
DEFAULT_CONFIG = HERE / "config.json"
# Case-sensitive patterns: tags and matricules are upper case ("le-12" is not a tag).
CASE_SENSITIVE = re.DOTALL | re.MULTILINE
# An e-mail with any domain, also internal ones (usine.local) that Presidio's own
# e-mail recognizer rejects because their top-level domain is not public.
INTERNAL_EMAIL = r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)*\b"

logging.getLogger("presidio-analyzer").setLevel(logging.ERROR)
logging.getLogger("presidio-anonymizer").setLevel(logging.ERROR)

# Offline: Presidio's e-mail recognizer checks the domain with tldextract, which downloads the
# public suffix list on first use (no text is sent, but it is a network call). Use the copy
# bundled with tldextract instead, with no disk cache: the analysis makes no network call.
tldextract.tldextract.TLD_EXTRACTOR = tldextract.TLDExtract(suffix_list_urls=(), cache_dir=None)


def load_config(path: str | Path = DEFAULT_CONFIG) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


class FrenchNerRecognizer(SpacyRecognizer):
    """spaCy NER with two filters for French maintenance notes (seen on the examples).

    The French model often takes a capitalized common noun for a name or a place
    ("Débit", "Écart", "Roulement SKF 6309", "ISO 10816-7"). So:
    - keep only the proper nouns (PROPN) of a span: "laboratoire de Lille" -> "Lille";
      a span without a proper noun is dropped;
    - drop a span with a digit: tags and ids (P-104, AB-017) are the job of the patterns.
    """

    def analyze(self, text, entities, nlp_artifacts=None):
        results = super().analyze(text, entities, nlp_artifacts)
        doc = getattr(nlp_artifacts, "tokens", None)
        if doc is None:
            return results
        kept = []
        for r in results:
            names = [t for t in doc if r.start <= t.idx and t.idx + len(t.text) <= r.end and t.pos_ == "PROPN"]
            if not names:
                continue
            start, end = names[0].idx, names[-1].idx + len(names[-1].text)
            if any(c.isdigit() for c in text[start:end]):
                continue
            r.start, r.end = start, end
            kept.append(r)
        return kept


def build_analyzer(cfg: dict) -> AnalyzerEngine:
    """French analyzer: spaCy NER for names and places, plus the SYNESIS recognizers."""
    lang = cfg["langue"]
    nlp_engine = NlpEngineProvider(nlp_configuration={
        "nlp_engine_name": "spacy",
        "models": [{"lang_code": lang, "model_name": cfg["modele_spacy"]}],
        "ner_model_configuration": {
            "model_to_presidio_entity_mapping": cfg["ner"],
            # ORG and MISC are too noisy in maintenance notes, and a maker (SKF) is part of the lesson.
            "labels_to_ignore": ["ORG", "MISC"],
        },
    }).create_engine()

    ctx = cfg["contexte"]
    registry = RecognizerRegistry(supported_languages=[lang])
    recognizers = [
        (FrenchNerRecognizer if cfg.get("filtre_noms_propres", True) else SpacyRecognizer)(
            supported_language=lang, supported_entities=sorted(set(cfg["ner"].values()))),
        EmailRecognizer(supported_language=lang, context=ctx["EMAIL_ADDRESS"]),
        PatternRecognizer(supported_entity="EMAIL_ADDRESS", name="EmailInterneRecognizer", supported_language=lang,
                          patterns=[Pattern("email_interne", INTERNAL_EMAIL, 0.5)], context=ctx["EMAIL_ADDRESS"]),
        PhoneRecognizer(supported_language=lang, supported_regions=cfg["regions_telephone"], context=ctx["PHONE_NUMBER"]),
        PatternRecognizer(supported_entity="SITE", name="SiteRecognizer", supported_language=lang, deny_list=cfg["sites"]),
        PatternRecognizer(supported_entity="ASSET_TAG", name="EquipementRecognizer", supported_language=lang,
                          patterns=[Pattern("tag_isa", cfg["regex_equipement"], 0.6)], global_regex_flags=CASE_SENSITIVE),
        PatternRecognizer(supported_entity="EMPLOYEE_ID", name="MatriculeRecognizer", supported_language=lang,
                          patterns=[Pattern("matricule", cfg["regex_matricule"], 0.5)], context=ctx["EMPLOYEE_ID"],
                          global_regex_flags=CASE_SENSITIVE),
    ]
    for r in recognizers:
        registry.add_recognizer(r)
    return AnalyzerEngine(nlp_engine=nlp_engine, registry=registry, supported_languages=[lang])


def winners(results: list) -> list:
    """Results kept for the review: drop a result inside another one with a higher or equal score."""
    kept = []
    for r in sorted(results, key=lambda x: (-x.score, x.start)):
        if any(k.start <= r.start and r.end <= k.end for k in kept):
            continue
        kept.append(r)
    return sorted(kept, key=lambda x: x.start)


class Anonymiseur:
    def __init__(self, cfg: dict | None = None):
        self.cfg = cfg or load_config()
        self.analyzer = build_analyzer(self.cfg)
        self.anonymizer = AnonymizerEngine()
        labels = self.cfg["etiquettes"]
        self.operators = {e: OperatorConfig("replace", {"new_value": v}) for e, v in labels.items()}
        self.operators["DEFAULT"] = OperatorConfig("replace", {"new_value": "<DONNÉE>"})

    def texte(self, text: str) -> tuple[str, list[dict]]:
        """Anonymized text and what was found (type, value, score, recognizer)."""
        results = self.analyzer.analyze(text=text, language=self.cfg["langue"], entities=list(self.cfg["etiquettes"]),
                                        score_threshold=self.cfg["seuil"], allow_list=self.cfg["mots_autorises"])
        out = self.anonymizer.anonymize(text=text, analyzer_results=results, operators=self.operators)
        found = [{
            "type": self.cfg["etiquettes"].get(r.entity_type, r.entity_type),
            "valeur": text[r.start:r.end],
            "score": round(r.score, 2),
            "outil": (r.recognition_metadata or {}).get("recognizer_name", ""),
        } for r in winners(results)]
        return out.text, found

    def anticorps(self, ab: dict) -> tuple[dict, list[dict]]:
        """The antibody to share (free text anonymized) and the review for the human."""
        shared = dict(ab)
        review, counts = [], {}
        for field in self.cfg["champs_texte"]:
            value = ab.get(field)
            if not isinstance(value, str) or not value.strip():
                continue
            after, found = self.texte(value)
            shared[field] = after
            review.append({"champ": field, "avant": value, "apres": after, "trouves": found})
            for f in found:
                counts[f["type"]] = counts.get(f["type"], 0) + 1
        shared["anonymisation"] = {
            "outil": "Presidio " + version("presidio-analyzer"),
            "modele": self.cfg["modele_spacy"],
            "champs": [r["champ"] for r in review],
            "remplacements": counts,
            "statut": "à relire par un humain avant le partage",
        }
        return shared, review


def read_antibodies(path: Path) -> tuple[object, list[dict]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    items = data if isinstance(data, list) else data.get("anticorps", [])
    return data, items


def print_review(ab: dict, review: list[dict]) -> None:
    print("\n=== " + ab.get("id", "?") + " · " + ab.get("titre", ""))
    for r in review:
        print("-- " + r["champ"])
        print("   avant : " + r["avant"])
        print("   après : " + r["apres"])
        if r["trouves"]:
            print("   trouvé : " + " · ".join(f["type"] + " « " + f["valeur"] + " » " + str(f["score"]).replace(".", ",")
                                             for f in r["trouves"]))


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Anonymise le texte libre des anticorps SYNESIS avec Presidio (hors ligne).")
    parser.add_argument("fichier", nargs="?", help="JSON d'anticorps : une liste, ou un objet avec la clé « anticorps »")
    parser.add_argument("-o", "--sortie", help="JSON anonymisé à écrire (défaut : <fichier>.anonymise.json)")
    parser.add_argument("--texte", help="anonymise un seul texte et l'affiche")
    parser.add_argument("--config", default=str(DEFAULT_CONFIG), help="fichier de réglages (défaut : config.json)")
    parser.add_argument("--sans-revue", action="store_true", help="n'affiche pas la revue avant / après")
    args = parser.parse_args(argv)
    if not args.fichier and not args.texte:
        parser.error("donner un fichier JSON ou --texte")

    anon = Anonymiseur(load_config(args.config))
    if args.texte:
        after, found = anon.texte(args.texte)
        print(after)
        for f in found:
            print("   " + f["type"] + " « " + f["valeur"] + " » " + str(f["score"]).replace(".", ",") + " · " + f["outil"])
        return 0

    src = Path(args.fichier)
    data, items = read_antibodies(src)
    shared, total, fields = [], 0, 0
    for ab in items:
        out, review = anon.anticorps(ab)
        shared.append(out)
        fields += len(review)
        total += sum(len(r["trouves"]) for r in review)
        if not args.sans_revue:
            print_review(ab, review)

    if isinstance(data, list):
        result = shared
    else:
        result = dict(data)
        result["anticorps"] = shared
    dest = Path(args.sortie) if args.sortie else src.with_name(src.stem + ".anonymise.json")
    dest.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\n" + str(len(items)) + " anticorps, " + str(fields) + " champs de texte, " + str(total) + " remplacements.")
    print("Écrit : " + str(dest))
    print("À relire par un humain avant le partage : Presidio ne garantit pas de tout trouver.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
