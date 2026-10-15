"""
TrustX AI - Document Forensics & Tamper Detection Engine
Implements Error Level Analysis (ELA), Noise Variance Analysis, EXIF metadata inspection,
and synthetic structural document validation.
"""

import io
import base64
from typing import Dict, Any, Tuple, List
import numpy as np
from PIL import Image, ImageChops, ImageEnhance, ExifTags

class DocumentForensicsEngine:
    def __init__(self, ela_quality: int = 90, scale_multiplier: float = 18.0):
        self.ela_quality = ela_quality
        self.scale_multiplier = scale_multiplier
        self.known_manipulation_tools = [
            "adobe photoshop", "photoshop", "gimp", "canva", "picsart",
            "photopea", "lightroom", "paint.net", "snapseed", "pixlr"
        ]

    def perform_ela(self, image: Image.Image) -> Tuple[Image.Image, float, float]:
        """
        Perform Error Level Analysis (ELA).
        Resaves image at a standard JPEG quality (90) and computes absolute pixel difference.
        Returns:
            (colored_heatmap_image, mean_divergence, max_divergence)
        """
        # Ensure RGB mode
        orig = image.convert("RGB")
        
        # Save to buffer at known quality
        buffer = io.BytesIO()
        orig.save(buffer, "JPEG", quality=self.ela_quality)
        buffer.seek(0)
        resaved = Image.open(buffer)
        
        # Calculate absolute difference
        diff = ImageChops.difference(orig, resaved)
        
        # Calculate raw statistics
        diff_np = np.array(diff, dtype=np.float32)
        mean_diff = float(np.mean(diff_np))
        max_diff = float(np.max(diff_np))
        
        # Amplify difference for visual forensic inspection
        # Scale to emphasize high compression error zones
        diff_scaled = ImageEnhance.Brightness(diff).enhance(self.scale_multiplier)
        diff_scaled_np = np.array(diff_scaled)
        
        # Create a forensic thermal false-color heatmap from grayscale difference
        gray_diff = np.mean(diff_scaled_np, axis=2) / 255.0
        gray_diff = np.clip(gray_diff, 0.0, 1.0)
        
        # Thermal color mapping: Deep Blue -> Cyan -> Yellow -> Intense Red
        h, w = gray_diff.shape
        heatmap = np.zeros((h, w, 3), dtype=np.uint8)
        
        # Channel assignments based on normalized difference intensity
        heatmap[:, :, 0] = np.clip(255 * (gray_diff * 2.0 - 0.2), 0, 255).astype(np.uint8)  # Red
        heatmap[:, :, 1] = np.clip(255 * (1.0 - np.abs(gray_diff * 2.0 - 1.0)), 0, 255).astype(np.uint8)  # Green
        heatmap[:, :, 2] = np.clip(255 * (1.0 - gray_diff * 2.5), 0, 255).astype(np.uint8)  # Blue
        
        # Blend 35% with original grayscale for context
        orig_gray = np.array(orig.convert("L"))
        orig_gray_3ch = np.stack([orig_gray]*3, axis=2)
        blended = (0.65 * heatmap + 0.35 * orig_gray_3ch).astype(np.uint8)
        
        heatmap_img = Image.fromarray(blended)
        return heatmap_img, mean_diff, max_diff

    def analyze_noise_variance(self, image: Image.Image, block_size: int = 32) -> Tuple[float, float]:
        """
        Analyze high-frequency residual noise variance across grid blocks.
        Authentic camera captures have uniform sensor noise distribution.
        Spliced/pasted areas show abrupt variance discontinuities.
        """
        gray = np.array(image.convert("L"), dtype=np.float32)
        h, w = gray.shape
        
        if h < block_size * 2 or w < block_size * 2:
            return 0.0, 0.0
            
        # High-pass filter using a discrete Laplacian kernel
        laplacian_kernel = np.array([
            [0,  1, 0],
            [1, -4, 1],
            [0,  1, 0]
        ], dtype=np.float32)
        
        # Approximate convolution via slicing
        pad_gray = np.pad(gray, 1, mode="reflect")
        noise = (
            pad_gray[:-2, 1:-1] +
            pad_gray[2:, 1:-1] +
            pad_gray[1:-1, :-2] +
            pad_gray[1:-1, 2:] -
            4 * pad_gray[1:-1, 1:-1]
        )
        
        # Compute block-level noise variances
        block_variances = []
        for y in range(0, h - block_size + 1, block_size):
            for x in range(0, w - block_size + 1, block_size):
                block = noise[y:y+block_size, x:x+block_size]
                var = np.var(block)
                block_variances.append(var)
                
        block_variances = np.array(block_variances)
        if len(block_variances) == 0:
            return 0.0, 0.0
            
        median_var = float(np.median(block_variances))
        if median_var < 1e-4:
            median_var = 1.0
            
        # Inconsistency ratio: 95th percentile vs median variance
        p95_var = float(np.percentile(block_variances, 95))
        inconsistency_ratio = p95_var / median_var
        
        # Normalize into a 0 - 100 risk score
        noise_risk = float(np.clip((inconsistency_ratio - 1.5) * 20.0, 0.0, 100.0))
        return noise_risk, inconsistency_ratio

    def inspect_metadata(self, image: Image.Image) -> Tuple[float, List[str], List[str]]:
        """
        Inspect EXIF metadata for editing software signatures, missing hardware tags,
        and compression history.
        """
        findings = []
        software_detected = []
        risk_points = 0.0
        
        exif_data = {}
        try:
            raw_exif = image._getexif()
            if raw_exif:
                for tag_id, val in raw_exif.items():
                    tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                    exif_data[tag_name] = str(val)
        except Exception:
            pass

        # Check for image editing software signature
        for tag, val in exif_data.items():
            val_lower = str(val).lower()
            for tool in self.known_manipulation_tools:
                if tool in val_lower:
                    software_detected.append(f"{tool.title()} (Tag: {tag})")
                    risk_points += 45.0
                    findings.append(f"Image editing software signature found in metadata: '{tool.title()}'.")
                    break

        # Check if EXIF is completely stripped in what is presented as a camera photo
        if not exif_data:
            risk_points += 15.0
            findings.append("Document image contains no camera EXIF metadata (typical of web download, screenshot, or stripped files).")
        else:
            # Check camera hardware tags
            has_camera_make = "Make" in exif_data or "Model" in exif_data
            if not has_camera_make:
                risk_points += 10.0
                findings.append("Missing digital camera sensor hardware tags (Make/Model).")
            else:
                findings.append(f"Camera sensor metadata verified: {exif_data.get('Make', '')} {exif_data.get('Model', '')}.")

        # Check for synthetic EXIF tampering tags
        if "Software" in exif_data and not software_detected:
            software_detected.append(exif_data["Software"])
            findings.append(f"Software metadata tag: {exif_data['Software']}.")

        metadata_risk_score = float(np.clip(risk_points, 0.0, 100.0))
        return metadata_risk_score, software_detected, findings

    def analyze_document(self, image: Image.Image) -> Dict[str, Any]:
        """
        Run comprehensive forensic pipeline on document image.
        """
        # 1. Error Level Analysis
        ela_img, mean_div, max_div = self.perform_ela(image)
        
        # Threshold: if max divergence exceeds 35.0, or mean divergence has heavy variance
        ela_anomaly = (max_div > 42.0) or (mean_div > 8.5)
        ela_risk = float(np.clip((max_div - 25.0) * 1.8 + (mean_div * 2.5), 5.0, 95.0))
        
        # 2. Noise Variance Analysis
        noise_risk, noise_ratio = self.analyze_noise_variance(image)
        
        # 3. Metadata Analysis
        meta_risk, software_detected, meta_findings = self.inspect_metadata(image)
        
        # 4. Text & Boundary Sharpness Check
        # Spliced text often has unnatural sharp boundary gradients compared to background
        gray = np.array(image.convert("L"), dtype=np.float32)
        grad_y, grad_x = np.gradient(gray)
        grad_mag = np.sqrt(grad_x**2 + grad_y**2)
        sharp_edge_ratio = float(np.sum(grad_mag > 120.0) / (grad_mag.size + 1e-6))
        text_boundary_anomaly = sharp_edge_ratio > 0.045
        
        findings = []
        if ela_anomaly:
            findings.append(f"High localized compression variance detected in ELA (Max Error: {max_div:.1f}, Mean: {mean_div:.1f}), indicating potential digital splicing or text inpainting.")
        else:
            findings.append(f"ELA compression distribution is largely uniform across document surface (Max Error: {max_div:.1f}).")
            
        if noise_risk > 35.0:
            findings.append(f"Significant sensor noise variance discrepancy across image blocks (Ratio: {noise_ratio:.2f}x), suggesting composite image layers.")
        else:
            findings.append(f"High-frequency sensor noise variance is consistent across image blocks (Ratio: {noise_ratio:.2f}x).")
            
        if text_boundary_anomaly:
            findings.append("Disproportionate high-frequency gradient edges detected near typography/photo boundaries.")

        findings.extend(meta_findings)

        # Multi-signal forensic risk aggregation
        # Forensic Tamper Risk Score: 0 (clean) to 100 (heavily tampered)
        raw_tamper_score = (
            0.40 * ela_risk +
            0.30 * noise_risk +
            0.20 * meta_risk +
            (10.0 if text_boundary_anomaly else 0.0)
        )
        tamper_risk_score = float(np.clip(raw_tamper_score, 4.0, 98.0))
        
        # Convert ELA heatmap to Base64 data URI
        buf = io.BytesIO()
        ela_img.save(buf, format="PNG")
        buf.seek(0)
        ela_b64 = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('utf-8')}"
        
        confidence = float(np.clip(85.0 + (10.0 if len(image.getbands()) == 3 else 0.0), 75.0, 96.0))
        
        return {
            "tamper_risk_score": round(tamper_risk_score, 1),
            "ela_anomaly_detected": bool(ela_anomaly),
            "ela_max_divergence": round(max_div, 2),
            "noise_inconsistency_score": round(noise_risk, 1),
            "metadata_risk_score": round(meta_risk, 1),
            "metadata_software_detected": software_detected,
            "compression_resave_detected": bool(mean_div > 7.0),
            "text_boundary_anomaly": bool(text_boundary_anomaly),
            "findings": findings,
            "ela_heatmap_base64": ela_b64,
            "confidence_score": round(confidence, 1)
        }

doc_forensics_engine = DocumentForensicsEngine()
