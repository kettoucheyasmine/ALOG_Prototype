import json
import re
import sys
from pathlib import Path
from joblib import load
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / 'triage_model.joblib'

CATEGORICAL_MAPS = {
    'conscience': {'alerte': 0, 'confus': 1, 'inconscient': 2},
    'respiration': {'normale': 0, 'lente': 1, 'rapide': 2, 'absente': 3},
    'saignement': {'non': 0, 'modere': 1, 'massif': 2},
    'ageGroupe': {'nourrisson': 0, 'enfant': 1, 'adulte': 2, 'senior': 3},
    'evolution': {'stable': 0, 'ameliore': 0, 'fluctuant': 1, 'aggrave': 2},
}

SERIOUS_MOTIFS = [
    'arrêt cardiaque', 'avc', 'convulsions', 'étouffement', 'intoxication',
    'accident de la route', 'accouchement imminent', 'trauma',
]

SERIOUS_SYMPTOMS = [
    'douleur thoracique', 'difficultés respiratoires', 'palpitations', 'allergie sévère', 'perte de connaissance',
]


def normalize_input(data: dict) -> dict:
    return {
        'risques': data.get('risques', []) if isinstance(data.get('risques', []), list) else [],
        'conscience': str(data.get('conscience', 'alerte')).lower(),
        'respiration': str(data.get('respiration', 'normale')).lower(),
        'douleurIntensity': int(data.get('douleurIntensity', 0)),
        'douleurEval': bool(data.get('douleurEval', True)),
        'saignement': str(data.get('saignement', 'non')).lower(),
        'ageGroupe': str(data.get('ageGroupe', 'adulte')).lower(),
        'evolution': str(data.get('evolution', 'stable')).lower(),
        'motif': str(data.get('motif', '')).lower(),
        'douleurLoc': str(data.get('douleurLoc', '')).lower(),
    }


def featurize(record: dict):
    features = {
        'risques_count': min(4, len(record['risques'])),
        'conscience': CATEGORICAL_MAPS['conscience'].get(record['conscience'], 0),
        'respiration': CATEGORICAL_MAPS['respiration'].get(record['respiration'], 0),
        'douleurIntensity': record['douleurIntensity'],
        'douleurEval': int(record['douleurEval']),
        'saignement': CATEGORICAL_MAPS['saignement'].get(record['saignement'], 0),
        'ageGroupe': CATEGORICAL_MAPS['ageGroupe'].get(record['ageGroupe'], 2),
        'evolution': CATEGORICAL_MAPS['evolution'].get(record['evolution'], 0),
        'motif_critical': int(any(k in record['motif'] for k in SERIOUS_MOTIFS)),
        'motif_serious': int(any(k in record['motif'] for k in SERIOUS_SYMPTOMS)),
        'has_douleur': int(bool(record['douleurLoc'])),
    }
    return features


def normalize_json_like(raw: str) -> str:
    raw = raw.strip()
    if not raw.startswith('{') or raw.count(':') == 0:
        return raw

    # Quote keys like {conscience:alerte} -> {"conscience":"alerte"}
    raw = re.sub(r'([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', raw)
    raw = re.sub(r':\s*(?=[,}])', ':""', raw)

    def quote_value(match):
        value = match.group(1).strip()
        if value in {'true', 'false', 'null'}:
            return ':' + value
        if re.match(r'^-?\d+(?:\.\d+)?$', value):
            return ':' + value
        if value.startswith(('[', '{', '"', "'")):
            return ':' + value
        return ':' + json.dumps(value)

    raw = re.sub(r':\s*([^,\}]+)(?=\s*(?:,|\}))', quote_value, raw)
    return raw


def main():
    if not MODEL_PATH.exists():
        raise RuntimeError(f'Model not found: {MODEL_PATH}. Run train_model.py first.')

    if len(sys.argv) > 1:
        raw = sys.argv[1]
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            normalized = normalize_json_like(raw)
            try:
                payload = json.loads(normalized)
            except json.JSONDecodeError as exc:
                raise ValueError(f'Unable to parse input payload after normalization: {exc}\nNormalized payload: {normalized}') from exc
    else:
        payload = json.load(sys.stdin)

    record = normalize_input(payload)
    features = featurize(record)
    df = pd.DataFrame([features])

    clf = load(MODEL_PATH)
    ccmu = int(clf.predict(df)[0])
    proba = clf.predict_proba(df).max().item() if hasattr(clf, 'predict_proba') else None

    result = {
        'ccmu': ccmu,
        'confidence': round(proba * 100) if proba is not None else None,
    }
    print(json.dumps(result))


if __name__ == '__main__':
    main()
