"""Export conservative roof predictions and optionally compare photo embeddings."""
import argparse
import json
import subprocess
from pathlib import Path
from collections import Counter

import numpy as np
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.preprocessing import normalize

from facade_roofs import INDEX, LABELS
from facade_sources import CACHE

CLASSES = np.array(["bay", "bungalow", "later", "villa"])


def cross_validate(model, features, labels, groups):
    scores = np.empty((len(labels), len(CLASSES)))
    for train, test in LeaveOneGroupOut().split(features, labels, groups):
        model.fit(features[train], labels[train])
        if not np.array_equal(model.classes_, CLASSES):
            raise ValueError("Need more suburbs with labels for every family")
        scores[test] = model.predict_proba(features[test])
    return scores


def report(name, labels, scores):
    predicted = CLASSES[scores.argmax(axis=1)]
    strong = scores.max(axis=1) >= 0.8
    result = dict(
        count=len(labels), accuracy=accuracy_score(labels, predicted),
        macro_f1=f1_score(labels, predicted, labels=CLASSES, average="macro"),
        confusion=confusion_matrix(labels, predicted, labels=CLASSES).tolist(),
        strong=int(strong.sum()), correct=int((strong & (predicted == labels)).sum()),
    )
    print(name, result)
    return result


def embeddings(rows):
    # Restrict work to the manifest. A larger or smaller previous run can
    # leave extra sheets behind. The Swift helper reuses existing prints.
    files = sorted({CACHE / "sheets" / row["sheet"] for row in rows})
    for start in range(0, len(files), 128):
        subprocess.run([CACHE / "prints", *files[start:start + 128]], check=True)
    vectors = []
    current = None
    for row in rows:
        path = (CACHE / "sheets" / row["sheet"]).with_suffix(".f32")
        if path != current:
            batch = np.fromfile(path, dtype="<f4").reshape(-1, 768)
            current = path
        vectors.append(batch[row["row"]])
    return normalize(np.stack(vectors).astype(float))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--roofs-only", action="store_true")
    args = parser.parse_args()
    with np.load(INDEX) as roofs:
        keys, geometry = roofs["keys"], roofs["features"]
    labels = json.loads(LABELS.read_text())
    lookup = {key: i for i, key in enumerate(keys)}
    i = np.array([lookup[key] for key in labels])
    y, area = np.array(list(labels.values())).T
    # Holloway Road sits in Aro Valley. Keep neighbouring streets together.
    area[area == "Holloway Road"] = "Aro Valley"
    forest = ExtraTreesClassifier(n_estimators=240, min_samples_leaf=2, random_state=42, n_jobs=3)
    roof_cv = cross_validate(forest, geometry[i], y, area)
    metrics = {"classes": CLASSES.tolist(), "roof_all": report("all roofs", y, roof_cv)}
    forest.fit(geometry[i], y)
    scores = forest.predict_proba(geometry)
    scores[i] = roof_cv
    # No matching visual family for "later". Preserve the existing fallback.
    estimates = {key: str(CLASSES[s.argmax()]) for key, s in zip(keys, scores)
                 if key not in labels and s.max() >= .8 and CLASSES[s.argmax()] != "later"}
    (CACHE / "roof_styles.json").write_text(json.dumps(estimates, sort_keys=True))
    print("Additional roof styles", Counter(estimates.values()))
    if args.roofs_only:
        return
    rows = json.loads((CACHE / "sheets.json").read_text())
    if not rows or len(rows) != len({row["key"] for row in rows}):
        raise ValueError("Expected one sheet row per distinct matched house")
    x = embeddings(rows)
    positions = np.array([lookup[r["key"]] for r in rows])
    labelled = np.array([r["key"] in labels for r in rows])
    if not labelled.any():
        raise ValueError("Include survey areas in --areas to train the photo classifier")
    truth, groups = np.array([labels[r["key"]] for r in rows if r["key"] in labels]).T
    groups[groups == "Holloway Road"] = "Aro Valley"
    print("paired labels", Counter(truth.tolist()), Counter(groups.tolist()))
    # Keep the roof-only and photo-only training sets identical for the comparison.
    paired = cross_validate(forest, geometry[positions[labelled]], truth, groups)
    head = LogisticRegression(alpha=0.05, max_iter=500)
    vision = cross_validate(head, x[labelled], truth, groups)
    combined = (vision + paired) / 2
    baseline = np.zeros_like(combined)
    for train, test in LeaveOneGroupOut().split(x[labelled], truth, groups):
        majority = Counter(truth[train]).most_common(1)[0][0]
        baseline[test, list(CLASSES).index(majority)] = 1
    for name, predictions in [("majority", baseline), ("roof_paired", paired),
                              ("vision", vision), ("combined", combined),
                              ("roof_full", scores[positions[labelled]]),
                              ("combined_full", (vision + scores[positions[labelled]]) / 2)]:
        metrics[name] = report(name, truth, predictions)

    head.fit(x[labelled], truth)
    images = head.predict_proba(x)
    images[labelled] = vision
    estimates = (images + scores[positions]) / 2
    for row, roof, image, both in zip(rows, scores[positions], images, estimates):
        row["label"] = labels.get(row["key"], [None])[0]
        for name, values in (("roof_full", roof), ("vision", image), ("combined_full", both)):
            row[name] = [str(CLASSES[values.argmax()]), round(float(values.max()), 4)]
    template = Path(__file__).with_name("facade_review.html").read_text()
    payload = json.dumps(dict(rows=rows, metrics=metrics)).replace("<", r"\u003c")
    (CACHE / "review.html").write_text(template.replace("FACADE_RESULTS", payload))
    (CACHE / "review.json").write_text(json.dumps(rows))
    (CACHE / "metrics.json").write_text(json.dumps(metrics, indent=2))
    # One small local table. Never overwrite the survey or the public tiles.
    np.savez_compressed(CACHE / "candidates.npz", keys=keys, roof_scores=scores.astype("f4"),
                        classes=CLASSES, image_indices=positions, image_scores=images.astype("f4"),
                        labelled=np.isin(keys, keys[i]))


if __name__ == "__main__":
    main()
