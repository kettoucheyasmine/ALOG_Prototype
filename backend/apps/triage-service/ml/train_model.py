import pandas as pd
from pathlib import Path
from joblib import dump
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / 'triage_dataset.csv'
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


def featurize(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    for col, mapping in CATEGORICAL_MAPS.items():
        df[col] = df[col].map(mapping).fillna(0).astype(int)

    df['risques_count'] = df['risques'].fillna('').apply(lambda x: len(x.split()) if x.strip() else 0)
    df['motif_critical'] = df['motif'].str.lower().apply(lambda v: int(any(k in v for k in SERIOUS_MOTIFS)))
    df['motif_serious'] = df['motif'].str.lower().apply(lambda v: int(any(k in v for k in SERIOUS_SYMPTOMS)))
    df['has_douleur'] = df['douleurLoc'].str.strip().apply(lambda v: int(bool(v)))
    df['douleurEval'] = df['douleurEval'].astype(int)

    features = [
        'risques_count', 'conscience', 'respiration', 'douleurIntensity',
        'douleurEval', 'saignement', 'ageGroupe', 'evolution', 'motif_critical', 'motif_serious', 'has_douleur'
    ]
    return df[features]


def main():
    if not CSV_PATH.exists():
        raise RuntimeError(f'Dataset not found: {CSV_PATH}. Run generate_dataset.py first.')

    df = pd.read_csv(CSV_PATH)
    X = featurize(df)
    y = df['ccmu'].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.18, random_state=42, stratify=y)

    clf = RandomForestClassifier(n_estimators=150, max_depth=8, random_state=42)
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    report = classification_report(y_test, y_pred, digits=3)
    print('=== Classification report ===')
    print(report)

    dump(clf, MODEL_PATH)
    print(f'Saved model to {MODEL_PATH}')


if __name__ == '__main__':
    main()
