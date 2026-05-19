from pathlib import Path
from random import choice, randrange, random, seed

seed(42)

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = BASE_DIR
CSV_PATH = OUTPUT_DIR / 'triage_dataset.csv'

CONSCIENCE = ['alerte', 'confus', 'inconscient']
RESPIRATION = ['normale', 'rapide', 'lente', 'absente']
SAIGNEMENT = ['non', 'modere', 'massif']
AGE_GROUP = ['nourrisson', 'enfant', 'adulte', 'senior']
EVOLUTION = ['stable', 'aggrave', 'fluctuant', 'ameliore']
MOTIFS = [
    'Douleur thoracique',
    'Palpitations',
    'Arrêt cardiaque suspecté',
    'Difficultés respiratoires',
    'Étouffement / Corps étranger',
    'Asthme sévère',
    'Perte de connaissance',
    'Convulsions',
    'AVC suspecté',
    'Confusion / Désorientation',
    'Chute',
    'Accident de la route',
    'Blessure par arme',
    'Trauma crânien',
    'Accouchement imminent',
    'Intoxication / Overdose',
    'Allergie sévère',
    'Douleur abdominale',
    'Brûlure étendue',
    'Fièvre élevée',
]
RISQUES = ['feu', 'gaz', 'violence', 'chimique', 'eau', 'electricite']


def compute_ccmu(record):
    score = 0
    if record['conscience'] == 'inconscient':
        score += 120
    elif record['conscience'] == 'confus':
        score += 40

    if record['respiration'] == 'absente':
        score += 110
    elif record['respiration'] in ['rapide', 'lente']:
        score += 35

    if record['douleurEval']:
        score += round((record['douleurIntensity'] / 10) * 30)
    elif record['douleurLoc']:
        score += 10

    if record['saignement'] == 'massif':
        score += 60
    elif record['saignement'] == 'modere':
        score += 18

    score += min(12, len(record['risques']) * 4)

    motif = record['motif'].lower()
    if any(keyword in motif for keyword in ['arrêt cardiaque', 'avc', 'convulsions', 'étouffement', 'intoxication', 'accident de la route', 'accouchement imminent', 'trauma']):
        score += 50
    elif any(keyword in motif for keyword in ['douleur thoracique', 'difficultés respiratoires', 'palpitations', 'allergie sévère', 'perte de connaissance']):
        score += 20

    if record['evolution'] in ['aggrave']:
        score += 25
    elif record['evolution'] == 'fluctuant':
        score += 10

    if record['ageGroupe'] in ['nourrisson', 'enfant', 'senior']:
        score += 12

    if score > 140:
        return 1
    if score > 90:
        return 2
    if score > 55:
        return 3
    if score > 30:
        return 4
    return 5


def random_record():
    risques = []
    if random() < 0.3:
        risques = [choice(RISQUES) for _ in range(randrange(1, 4))]
    return {
        'adresse': '',
        'typeLieu': choice(['Domicile', 'Voie publique', 'Entreprise', 'École / ERP', 'Autre']),
        'acces': '',
        'risques': list(dict.fromkeys(risques)),
        'motif': choice(MOTIFS),
        'conscience': choice(CONSCIENCE),
        'respiration': choice(RESPIRATION),
        'douleurLoc': choice(['', 'Thorax / Poitrine', 'Abdomen / Ventre', 'Tête / Nuque', 'Membre supérieur', 'Membre inférieur', 'Dos / Colonne', 'Généralisée']),
        'douleurIntensity': choice([0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
        'douleurEval': random() > 0.1,
        'saignement': choice(SAIGNEMENT),
        'ageGroupe': choice(AGE_GROUP),
        'evolution': choice(EVOLUTION),
        'notes': '',
    }


def generate_dataset(n=10000):
    dataset = []
    for i in range(n):
        record = random_record()
        record['ccmu'] = compute_ccmu(record)
        dataset.append(record)
    with CSV_PATH.open('w', encoding='utf-8') as f:
        header = [
            'adresse', 'typeLieu', 'acces', 'risques', 'motif', 'conscience',
            'respiration', 'douleurLoc', 'douleurIntensity', 'douleurEval', 'saignement',
            'ageGroupe', 'evolution', 'notes', 'ccmu'
        ]
        f.write(','.join(header) + '\n')
        for row in dataset:
            row_values = [
                row['adresse'], row['typeLieu'], row['acces'],
                ' '.join(row['risques']), row['motif'].replace(',', ''), row['conscience'],
                row['respiration'], row['douleurLoc'].replace(',', ''), str(row['douleurIntensity']),
                str(int(row['douleurEval'])), row['saignement'], row['ageGroupe'],
                row['evolution'], row['notes'].replace(',', ''), str(row['ccmu'])
            ]
            f.write(','.join(row_values) + '\n')
    print(f'Generated dataset with {n} records at {CSV_PATH}')


if __name__ == '__main__':
    generate_dataset(12000)
