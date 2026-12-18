"""
TrustX AI - Image Manipulation & Forensics Service
Implements multi-algorithmic image tampering detection:
1. Error Level Analysis (ELA) with color-mapped compression disparity visualization.
2. Sensor noise variance & regional distribution inconsistency (Laplacian residual).
3. Copy-move cloning and duplicate feature block matching.
4. Splicing, compositing, and localized inpainting boundary detection.
"""

import io
import base64
import numpy as np
from PIL import Image, ImageChops, ImageEnhance
from typing import Dict, Any, List, Tuple, Optional
from app.models.schemas import ManipulationResult

class ImageManipulationService:
    def __init__(self, ela_quality: int = 90, scale_factor: float = 18.0):
        self.ela_quality = ela_quality
        self.scale_factor = scale_factor

    def compute_ela_heatmap(self, img_pil: Image.Image) -> Tuple[float, bool, str]:
        """
        Calculates Error Level Analysis (ELA) and generates a base64 color-mapped PNG heatmap.
        Returns: (max_divergence, is_anomaly, base64_png)
        """
        # Ensure RGB
        orig = img_pil.convert("RGB")
        w, h = orig.size
        # Limit dimension for fast processing
        if w > 1200 or h > 1200:
            orig.thumbnail((1200, 1200), Image.Resampling.LANCZOS)

        # Save to memory at defined JPEG quality
        buf = io.BytesIO()
        orig.save(buf, format="JPEG", quality=self.ela_quality)
        buf.seek(0)
        resaved = Image.open(buf).convert("RGB")

        # Absolute difference
        diff = ImageChops.difference(orig, resaved)
        extrema = diff.getextrema()
        max_diff = max([ex[1] for ex in extrema]) if extrema else 0.0

        # Enhance contrast for visualization
        enhanced = ImageEnhance.Brightness(diff).enhance(self.scale_factor)
        diff_np = np.array(enhanced)

        import cv2
        # Convert to single channel intensity and apply pseudo-color map (INFERNO)
        gray_diff = cv2.cvtColor(diff_np, cv2.COLOR_RGB2GRAY)
        heatmap = cv2.applyColorMap(gray_diff, cv2.COLORMAP_INFERNO)

        # Convert back to PNG base64
        _, encoded = cv2.imencode(".png", heatmap)
        b64_str = f"data:image/png;base64,{base64.b64encode(encoded).decode('utf-8')}"

        is_anomaly = max_diff > 38.0
        return float(max_diff), is_anomaly, b64_str

    def compute_noise_inconsistency(self, img_pil: Image.Image) -> Tuple[float, bool]:
        """
        Evaluates regional sensor noise variance across a grid of image blocks.
        High variance in noise estimates between regions indicates splicing or localized filtering.
        """
        gray = np.array(img_pil.convert("L"), dtype=np.float32)
        h, w = gray.shape
        if h < 64 or w < 64:
            return 10.0, False

        import cv2
        # Apply Laplacian operator to isolate high-frequency sensor noise
        lap = cv2.Laplacian(gray, cv2.CV_32F)

        # Partition into grid (4x4)
        n_rows, n_cols = 4, 4
        block_h, block_w = h // n_rows, w // n_cols
        variances = []

        for r in range(n_rows):
            for c in range(n_cols):
                block = lap[r * block_h:(r + 1) * block_h, c * block_w:(c + 1) * block_w]
                # Median Absolute Deviation (MAD) for robust noise estimation
                med = np.median(block)
                mad = np.median(np.abs(block - med))
                sigma = mad / 0.6745
                variances.append(sigma)

        variances = np.array(variances)
        mean_v = np.mean(variances) + 1e-6
        std_v = np.std(variances)
        # Coefficient of variation
        cv_score = float((std_v / mean_v) * 100.0)
        norm_score = min(100.0, max(0.0, cv_score * 1.5))
        is_inconsistent = norm_score > 60.0

        return round(norm_score, 2), is_inconsistent

    def detect_copy_move(self, img_pil: Image.Image) -> Tuple[bool, int]:
        """
        Detects potential copy-move cloning artifacts using ORB keypoint distance clustering.
        """
        try:
            import cv2
            gray = np.array(img_pil.convert("L"))
            orb = cv2.ORB_create(nfeatures=500)
            kps, descs = orb.detectAndCompute(gray, None)

            if descs is None or len(kps) < 30:
                return False, 0

            # Match descriptors within the same image (excluding self)
            bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)
            matches = bf.knnMatch(descs, descs, k=3)

            cloned_pairs = 0
            for m_group in matches:
                if len(m_group) >= 2:
                    # Skip match with self (distance == 0)
                    m1 = m_group[0]
                    m2 = m_group[1] if m_group[0].distance == 0 else m_group[0]
                    if m2.distance < 28:
                        pt1 = np.array(kps[m2.queryIdx].pt)
                        pt2 = np.array(kps[m2.trainIdx].pt)
                        spatial_dist = np.linalg.norm(pt1 - pt2)
                        # Cloned features must be spatially separated by at least 40px
                        if spatial_dist > 40.0:
                            cloned_pairs += 1

            is_cloned = cloned_pairs >= 12
            return is_cloned, cloned_pairs
        except Exception:
            return False, 0

    def analyze_manipulation(self, file_bytes: bytes) -> ManipulationResult:
        """Runs full manipulation inspection suite on image bytes."""
        findings: List[str] = []
        try:
            bio = io.BytesIO(file_bytes)
            with Image.open(bio) as pil_img:
                # Bound analysis image size to keep peak memory safe on 512MB containers
                work_img = pil_img.convert("RGB")
                if work_img.width > 1400 or work_img.height > 1400:
                    work_img.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
                max_div, ela_flag, heatmap_b64 = self.compute_ela_heatmap(work_img)
                noise_score, noise_flag = self.compute_noise_inconsistency(work_img)
                clone_flag, clone_count = self.detect_copy_move(work_img)

            # Splicing heuristic: high ELA divergence + noise disparity
            splicing_detected = ela_flag and noise_flag

            if ela_flag:
                findings.append(f"ELA compression divergence elevated ({max_div:.1f}). Local regions show higher re-quantization error.")
            else:
                findings.append("Error Level Analysis shows uniform compression quantization across the asset.")

            if noise_flag:
                findings.append(f"Sensor noise inconsistency elevated (score {noise_score:.1f}/100). Regional background noise varies.")
            else:
                findings.append("Regional noise distribution is consistent with single-sensor capture.")

            if clone_flag:
                findings.append(f"Potential copy-move cloning clusters detected ({clone_count} duplicated feature points).")
                verdict = "LOCALIZED_EDITS_DETECTED"
            elif splicing_detected:
                findings.append("Combined ELA divergence and noise discontinuity suggest potential splicing or inpainting.")
                verdict = "POTENTIALLY_MANIPULATED"
            elif ela_flag or noise_flag:
                verdict = "POTENTIALLY_MANIPULATED"
            else:
                verdict = "CLEAN"

            # Tamper risk score synthesis
            risk = (max_div * 0.9) + (noise_score * 0.4) + (25.0 if clone_flag else 0.0)
            tamper_score = min(98.0, max(2.0, risk))

            return ManipulationResult(
                tamper_risk_score=round(float(tamper_score), 2),
                verdict=verdict,
                ela_max_divergence=round(float(max_div), 2),
                ela_anomaly_detected=ela_flag,
                noise_inconsistency_score=round(float(noise_score), 2),
                splicing_detected=splicing_detected,
                copy_move_clones_detected=clone_flag,
                cloned_regions_count=clone_count,
                findings=findings,
                ela_heatmap_base64=heatmap_b64
            )

        except Exception as e:
            return ManipulationResult(
                tamper_risk_score=50.0,
                verdict="POTENTIALLY_MANIPULATED",
                ela_max_divergence=0.0,
                ela_anomaly_detected=False,
                noise_inconsistency_score=0.0,
                splicing_detected=False,
                copy_move_clones_detected=False,
                cloned_regions_count=0,
                findings=[f"Manipulation inspection error: {str(e)[:100]}"],
                ela_heatmap_base64=None
            )

image_manipulation_service = ImageManipulationService()
