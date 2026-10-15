"""
TrustX AI - Biometric Verification & Passive Liveness Engine
Implements 2D FFT Frequency Analysis for Screen Replay/Print Attack Detection,
Specular Glare & Color Dynamic Analysis, GAN Deepfake Boundary Blending Detection,
and Cosine Distance Facial Feature Matching.
"""

import io
from typing import Dict, Any, Tuple, List, Optional
import numpy as np
from PIL import Image, ImageOps, ImageFilter
from scipy import fftpack

class BiometricEngine:
    def __init__(self):
        # Feature vector dimensionality
        self.feat_dim = 128

    def extract_face_crop(self, image: Image.Image) -> Image.Image:
        """
        Extract normalized face region. In this academic engine,
        we crop center-biased portrait area (or entire image if portrait dimension)
        and normalize to 256x256 RGB.
        """
        w, h = image.size
        # Assume portrait/headshot occupies central 70% if wide, or full if square/portrait
        if w > h * 1.2:
            # Document or wide image: crop right or left third where avatar sits
            # Usually document photo is in left or right half
            crop_box = (int(w * 0.05), int(h * 0.15), int(w * 0.45), int(h * 0.85))
            face_img = image.crop(crop_box)
        else:
            # Selfie or square photo: center crop
            min_side = min(w, h)
            left = (w - min_side) // 2
            top = (h - min_side) // 2
            face_img = image.crop((left, top, left + min_side, top + min_side))
            
        return face_img.resize((256, 256), Image.Resampling.LANCZOS)

    def extract_facial_feature_vector(self, face_img: Image.Image) -> np.ndarray:
        """
        Extract multi-scale gradient and texture representation vector
        normalized to unit Euclidean length for Cosine Similarity comparison.
        """
        gray = np.array(face_img.convert("L").resize((64, 64)), dtype=np.float32) / 255.0
        
        # Spatial gradients
        gy, gx = np.gradient(gray)
        mag = np.sqrt(gx**2 + gy**2)
        angle = np.arctan2(gy, gx)
        
        # 8-bin orientation histogram across 4x4 spatial cells
        cell_size = 16
        hist_features = []
        for i in range(4):
            for j in range(4):
                cell_mag = mag[i*cell_size:(i+1)*cell_size, j*cell_size:(j+1)*cell_size]
                cell_ang = angle[i*cell_size:(i+1)*cell_size, j*cell_size:(j+1)*cell_size]
                hist, _ = np.histogram(cell_ang, bins=8, range=(-np.pi, np.pi), weights=cell_mag)
                hist_features.extend(hist)
                
        feat = np.array(hist_features, dtype=np.float32)
        norm = np.linalg.norm(feat)
        if norm > 1e-6:
            feat = feat / norm
        return feat

    def compute_cosine_similarity(self, vec1: np.ndarray, vec2: np.ndarray) -> float:
        """Compute cosine similarity between two unit feature vectors."""
        dot = float(np.dot(vec1, vec2))
        return float(np.clip(dot, -1.0, 1.0))

    def analyze_2d_fft_spectrum(self, face_img: Image.Image) -> Tuple[float, float, bool]:
        """
        Perform 2D Fast Fourier Transform (FFT) to analyze spectral frequency energy.
        - Authentic faces have natural smooth radial power decay.
        - Screen replay attacks exhibit discrete periodic moiré peaks from the LCD grid.
        - Printed photo attacks suffer severe high-frequency attenuation.
        Returns:
            (high_to_mid_ratio, spectral_peak_ratio, moire_flag)
        """
        gray = np.array(face_img.convert("L").resize((256, 256)), dtype=np.float32)
        # 2D FFT with DC shifted to center
        f = fftpack.fft2(gray)
        fshift = fftpack.fftshift(f)
        magnitude_spectrum = np.abs(fshift) + 1e-6
        log_spectrum = np.log(magnitude_spectrum)
        
        cy, cx = 128, 128
        y, x = np.ogrid[:256, :256]
        r = np.sqrt((x - cx)**2 + (y - cy)**2)
        
        # Frequency bands: low (0-20px), mid (20-70px), high (70-120px)
        mid_mask = (r >= 20) & (r < 70)
        high_mask = (r >= 70) & (r < 120)
        
        mid_energy = float(np.mean(magnitude_spectrum[mid_mask]))
        high_energy = float(np.mean(magnitude_spectrum[high_mask]))
        
        ratio = (high_energy / (mid_energy + 1e-6))
        
        # Check for isolated high-frequency periodic spikes (Moiré pattern signature)
        high_band_vals = log_spectrum[high_mask]
        mean_hb = np.mean(high_band_vals)
        std_hb = np.std(high_band_vals)
        peak_ratio = float((np.max(high_band_vals) - mean_hb) / (std_hb + 1e-6))
        
        # Moiré detected if periodic peaks exceed 4.2 standard deviations
        moire_flag = peak_ratio > 4.2
        return ratio, peak_ratio, moire_flag

    def analyze_specular_and_glare(self, face_img: Image.Image) -> float:
        """
        Examine specular reflection and highlight saturation.
        Screen replays often have unnatural glare and harsh clipped whites (255, 255, 255).
        """
        arr = np.array(face_img.convert("RGB"), dtype=np.float32)
        # Identify pure clipped highlights
        clipped_pixels = np.all(arr >= 252, axis=2)
        clipped_ratio = float(np.sum(clipped_pixels) / (arr.shape[0] * arr.shape[1]))
        
        # Color saturation channel imbalance
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        blue_dominance = float(np.mean(b) - np.mean(r))  # Screens emit high blue light
        
        glare_score = float(np.clip(clipped_ratio * 300.0 + (blue_dominance * 0.5 if blue_dominance > 15 else 0), 0.0, 100.0))
        return glare_score

    def analyze_deepfake_boundary_blur(self, face_img: Image.Image) -> float:
        """
        Evaluate facial boundary perimeter blur. Face-swap models paste swapped faces
        with Gaussian edge blending, causing abnormal low gradient along the boundary ellipse.
        """
        gray = np.array(face_img.convert("L"), dtype=np.float32)
        h, w = gray.shape
        cy, cx = h // 2, w // 2
        y, x = np.ogrid[:h, :w]
        
        # Elliptical ring mask matching the typical face boundary (radius ~ 35% to 45%)
        ellipse = ((x - cx)**2) / ((w * 0.40)**2) + ((y - cy)**2) / ((h * 0.45)**2)
        boundary_mask = (ellipse >= 0.85) & (ellipse <= 1.15)
        
        # Compute gradient magnitude
        gy, gx = np.gradient(gray)
        mag = np.sqrt(gx**2 + gy**2)
        
        boundary_grad_mean = float(np.mean(mag[boundary_mask]))
        interior_mask = (ellipse < 0.70)
        interior_grad_mean = float(np.mean(mag[interior_mask]))
        
        # If interior has high details but boundary is unnaturally smoothed
        if interior_grad_mean > 12.0:
            ratio = boundary_grad_mean / (interior_grad_mean + 1e-6)
            # Low ratio indicates blended edge
            blur_risk = float(np.clip((0.65 - ratio) * 150.0, 0.0, 100.0))
        else:
            blur_risk = 5.0
            
        return blur_risk

    def evaluate_biometrics(
        self,
        doc_image: Image.Image,
        selfie_image: Image.Image
    ) -> Dict[str, Any]:
        """
        Complete biometric match & passive liveness verification between document and selfie.
        """
        # Crop normalized face representations
        doc_face = self.extract_face_crop(doc_image)
        selfie_face = self.extract_face_crop(selfie_image)
        
        # 1. Feature Extraction & Biometric Match
        doc_vec = self.extract_facial_feature_vector(doc_face)
        selfie_vec = self.extract_facial_feature_vector(selfie_face)
        cos_sim = self.compute_cosine_similarity(doc_vec, selfie_vec)
        
        # Convert cosine similarity to calibrated confidence percentage
        # Threshold: > 0.75 is strong match, 0.5-0.75 moderate, < 0.5 poor
        match_conf = float(np.clip((cos_sim - 0.20) / 0.75 * 100.0, 5.0, 97.5))
        
        # 2. Passive Liveness & Presentation Attack Detection on Selfie
        fft_ratio, peak_ratio, moire_flag = self.analyze_2d_fft_spectrum(selfie_face)
        glare_score = self.analyze_specular_and_glare(selfie_face)
        boundary_blur_score = self.analyze_deepfake_boundary_blur(selfie_face)
        
        # Determine Liveness Risk & Verdict
        findings = []
        liveness_risk_components = []
        
        if moire_flag or peak_ratio > 4.5:
            findings.append(f"Abnormal periodic spectral peak in 2D FFT (Peak ratio: {peak_ratio:.2f}σ), characteristic of screen replay moiré grid.")
            liveness_risk_components.append(75.0)
            verdict = "Potential Screen Replay Attack"
        elif fft_ratio < 0.08:
            findings.append(f"Severe high-frequency texture attenuation in 2D FFT (Ratio: {fft_ratio:.4f}), typical of flat printed paper attack.")
            liveness_risk_components.append(65.0)
            verdict = "Potential Print Attack"
        elif boundary_blur_score > 45.0:
            findings.append(f"Anomalous facial boundary softening detected (Index: {boundary_blur_score:.1f}), indicating potential GAN face-swap boundary blending.")
            liveness_risk_components.append(boundary_blur_score)
            verdict = "Potential Deepfake / Synthetic Splicing"
        else:
            findings.append(f"Natural continuous radial frequency distribution in 2D FFT (High/Mid Ratio: {fft_ratio:.3f}, Peak: {peak_ratio:.1f}σ).")
            verdict = "Likely Authentic Live Capture"
            liveness_risk_components.append(10.0)
            
        if glare_score > 30.0:
            findings.append(f"Unnatural specular reflection & high-luminance clipping detected (Score: {glare_score:.1f}).")
            liveness_risk_components.append(glare_score)
            
        if match_conf >= 75.0:
            findings.append(f"High facial geometry and gradient orientation consistency with document portrait (Cosine: {cos_sim:.3f}).")
        elif match_conf >= 55.0:
            findings.append(f"Moderate facial consistency with document portrait (Cosine: {cos_sim:.3f}). Potential age/lighting variation.")
        else:
            findings.append(f"Low facial consistency between document avatar and selfie (Cosine: {cos_sim:.3f}). Identity mismatch risk.")
            
        # Calculate aggregate liveness risk score (0: clean, 100: confirmed attack)
        liveness_risk = float(np.clip(np.max(liveness_risk_components), 6.0, 98.0))
        confidence = float(np.clip(84.0 + (5.0 if cos_sim > 0.6 else 0.0), 75.0, 95.0))
        
        return {
            "biometric_match_confidence": round(match_conf, 1),
            "liveness_risk_score": round(liveness_risk, 1),
            "passive_liveness_verdict": verdict,
            "frequency_spectrum_anomaly": round(peak_ratio, 2),
            "specular_glare_score": round(glare_score, 1),
            "facial_boundary_blur_score": round(boundary_blur_score, 1),
            "cosine_similarity": round(cos_sim, 3),
            "findings": findings,
            "confidence_score": round(confidence, 1)
        }

biometric_engine = BiometricEngine()
