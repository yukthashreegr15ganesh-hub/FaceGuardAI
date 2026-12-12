from __future__ import annotations

from pathlib import Path

from app.cv.engine import DetectorUnavailableError, FaceDetectionEngine
from app.cv.haar_detector import HaarFaceDetector
from app.cv.preprocessor import preprocess_image_bytes
from app.cv.yunet_detector import YuNetFaceDetector
from app.schemas import DetectionMethod
from tests.conftest import make_image_bytes


FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "face_detection_yunet_2023mar.onnx"


def test_haar_single_and_multi_face_detection():
    haar = HaarFaceDetector()
    assert haar.is_available is True

    single_prep = preprocess_image_bytes(
        (FIXTURES_DIR / "single_face.jpg").read_bytes(), "single_face.jpg", 10 * 1024 * 1024
    )
    single_res = haar.detect(single_prep.bgr_image)
    assert single_res.available is True
    assert single_res.face_count == 1
    box = single_res.boxes[0]
    assert box.x >= 0 and box.y >= 0 and box.width > 0 and box.height > 0
    assert box.confidence is None
    assert box.detector == "haar"

    multi_prep = preprocess_image_bytes(
        (FIXTURES_DIR / "multi_face.jpg").read_bytes(), "multi_face.jpg", 10 * 1024 * 1024
    )
    multi_res = haar.detect(multi_prep.bgr_image)
    assert multi_res.face_count == 3


def test_yunet_single_and_multi_face_with_confidence():
    yunet = YuNetFaceDetector(MODEL_PATH)
    assert yunet.is_available is True

    single_prep = preprocess_image_bytes(
        (FIXTURES_DIR / "single_face.jpg").read_bytes(), "single_face.jpg", 10 * 1024 * 1024
    )
    single_res = yunet.detect(single_prep.bgr_image, score_threshold=0.6)
    assert single_res.available is True
    assert single_res.face_count == 1
    assert single_res.average_confidence is not None
    assert 0.6 <= single_res.average_confidence <= 1.0
    assert single_res.boxes[0].confidence is not None

    multi_prep = preprocess_image_bytes(
        (FIXTURES_DIR / "multi_face.jpg").read_bytes(), "multi_face.jpg", 10 * 1024 * 1024
    )
    multi_res = yunet.detect(multi_prep.bgr_image, score_threshold=0.6)
    assert multi_res.face_count == 3
    for b in multi_res.boxes:
        assert 0.6 <= (b.confidence or 0.0) <= 1.0
        assert b.x + b.width <= multi_prep.metadata.processed_width
        assert b.y + b.height <= multi_prep.metadata.processed_height


def test_yunet_unavailable_model_handled_gracefully(tmp_path: Path):
    missing_detector = YuNetFaceDetector(tmp_path / "does_not_exist.onnx")
    assert missing_detector.is_available is False
    blank = preprocess_image_bytes(make_image_bytes(200, 200), "blank.png", 1024 * 1024)
    res = missing_detector.detect(blank.bgr_image)
    assert res.available is False
    assert res.face_count == 0
    assert res.unavailable_reason is not None

    empty_file = tmp_path / "empty.onnx"
    empty_file.write_bytes(b"")
    empty_detector = YuNetFaceDetector(empty_file)
    assert empty_detector.is_available is False


def test_engine_compare_mode_and_unavailable_error(tmp_path: Path):
    engine = FaceDetectionEngine(yunet_model_path=MODEL_PATH)
    raw = (FIXTURES_DIR / "multi_face.jpg").read_bytes()
    output = engine.run_detection(raw, "multi_face.jpg", method=DetectionMethod.COMPARE)
    assert output.comparison is not None
    assert output.comparison["yunet"].face_count == 3
    assert output.comparison["haar"].face_count == 3
    assert len(output.annotated_png_bytes) > 0

    broken_engine = FaceDetectionEngine(yunet_model_path=tmp_path / "missing.onnx")
    try:
        broken_engine.run_detection(raw, "multi_face.jpg", method=DetectionMethod.YUNET)
        assert False, "Expected DetectorUnavailableError"
    except DetectorUnavailableError:
        pass

    # Compare mode still returns Haar results gracefully when YuNet is unavailable
    fallback_compare = broken_engine.run_detection(raw, "multi_face.jpg", method=DetectionMethod.COMPARE)
    assert fallback_compare.comparison["yunet"].available is False
    assert fallback_compare.comparison["haar"].available is True
    assert fallback_compare.comparison["haar"].face_count == 3
