"""
TrustX AI - Synthetic Dataset & ID Credential Generator
Generates realistic, high-fidelity synthetic ID cards, authentic selfies,
and tampered/spoofed attack samples for academic Viva demonstrations.
ZERO real personal data is utilized.
"""

import math
import os
from typing import Dict, Any, Tuple, List
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from app.core.config import settings
from app.models.schemas import SyntheticPersona, RiskTier

class SyntheticDatasetGenerator:
    def __init__(self, output_dir=None):
        self.output_dir = output_dir or settings.SYNTHETIC_DIR
        os.makedirs(self.output_dir, exist_ok=True)

    def _draw_guilloche_background(self, draw: ImageDraw.ImageDraw, width: int, height: int):
        """Draw mathematical guilloche wave security patterns."""
        for i in range(12):
            points = []
            phase = i * 0.45
            for x in range(0, width, 4):
                y = int(height * 0.5 + 45 * math.sin(x * 0.02 + phase) + 25 * math.cos(x * 0.015 - phase))
                points.append((x, y))
            draw.line(points, fill=(210, 225, 245, 60), width=1)

    def _draw_synthetic_avatar(self, bg_color: Tuple[int, int, int], skin_tone: Tuple[int, int, int], hair_color: Tuple[int, int, int], glasses: bool = False) -> Image.Image:
        """Create a clean synthetic vector portrait avatar."""
        img = Image.new("RGB", (200, 240), color=bg_color)
        draw = ImageDraw.Draw(img)
        
        # Shoulders / Torso
        torso_color = (45, 65, 95)
        draw.ellipse([20, 160, 180, 310], fill=torso_color)
        
        # Neck
        draw.rectangle([85, 130, 115, 175], fill=skin_tone)
        
        # Head / Face
        draw.ellipse([55, 45, 145, 155], fill=skin_tone)
        
        # Hair
        draw.ellipse([50, 30, 150, 95], fill=hair_color)
        
        # Eyes
        draw.ellipse([72, 85, 86, 95], fill=(30, 30, 30))
        draw.ellipse([114, 85, 128, 95], fill=(30, 30, 30))
        # Pupils
        draw.ellipse([77, 88, 81, 92], fill=(255, 255, 255))
        draw.ellipse([119, 88, 123, 92], fill=(255, 255, 255))
        
        # Eyebrows
        draw.line([(70, 78), (88, 78)], fill=hair_color, width=3)
        draw.line([(112, 78), (130, 78)], fill=hair_color, width=3)
        
        # Nose
        draw.line([(100, 95), (96, 112)], fill=(skin_tone[0]-25, skin_tone[1]-25, skin_tone[2]-25), width=2)
        draw.line([(96, 112), (105, 112)], fill=(skin_tone[0]-25, skin_tone[1]-25, skin_tone[2]-25), width=2)
        
        # Mouth / Smile
        draw.arc([82, 115, 118, 135], start=10, end=170, fill=(180, 70, 70), width=3)
        
        # Glasses (optional)
        if glasses:
            draw.rectangle([68, 80, 90, 98], outline=(20, 20, 20), width=2)
            draw.rectangle([110, 80, 132, 98], outline=(20, 20, 20), width=2)
            draw.line([(90, 89), (110, 89)], fill=(20, 20, 20), width=2)
            
        return img

    def generate_synthetic_id_card(
        self,
        name: str,
        doc_type: str,
        doc_number: str,
        dob: str,
        expiry: str,
        avatar_img: Image.Image,
        is_tampered_date: bool = False,
        is_tampered_photo: bool = False,
        substitute_avatar: Image.Image = None
    ) -> Image.Image:
        """
        Generate a photorealistic synthetic identity card.
        Optionally applies localized forensic tampering (date splice, photo swap).
        """
        w, h = 640, 400
        card = Image.new("RGB", (w, h), color=(248, 250, 253))
        draw = ImageDraw.Draw(card)
        
        # Header banner
        header_color = (24, 43, 73)
        draw.rectangle([0, 0, w, 65], fill=header_color)
        
        # Security Guilloche Background
        self._draw_guilloche_background(draw, w, h)
        
        # Header Typography
        draw.text((25, 14), "REPUBLIC OF LUMINA // DIGITAL IDENTITY CREDENTIAL", fill=(255, 255, 255))
        draw.text((25, 36), "VERIFIED TRUST IDENTIFIER • ACADEMIC SYNTHETIC SPECIMEN", fill=(170, 195, 230))
        
        # Hologram / Chip simulation
        draw.rounded_rectangle([540, 15, 615, 52], radius=6, fill=(212, 175, 55), outline=(255, 235, 130), width=2)
        draw.text((550, 26), "SECURE", fill=(40, 30, 0))
        
        # Photo Frame
        photo_box = (35, 90, 195, 280)
        draw.rectangle([33, 88, 197, 282], outline=(180, 195, 215), width=2)
        
        active_avatar = substitute_avatar if is_tampered_photo and substitute_avatar else avatar_img
        resized_avatar = active_avatar.resize((160, 190), Image.Resampling.LANCZOS)
        card.paste(resized_avatar, (35, 90))
        
        # Photo Splicing Artifact (if tampered photo)
        if is_tampered_photo:
            # Create a slight jagged misaligned border and noise discontinuity
            splice_draw = ImageDraw.Draw(card)
            splice_draw.rectangle([34, 89, 196, 281], outline=(230, 50, 50), width=1)
            # Inject subtle noise block
            noise = np.random.normal(0, 25, (190, 160, 3)).astype(np.uint8)
            noise_img = Image.fromarray(noise, mode="RGB")
            card.paste(Image.blend(resized_avatar, noise_img, 0.18), (35, 90))
            
        # Credential Details Typography
        text_x = 225
        y = 95
        
        # Full Name
        draw.text((text_x, y), "FULL NAME / NOM COMPLET", fill=(120, 135, 155))
        draw.text((text_x, y + 16), name.upper(), fill=(15, 25, 45))
        
        # Credential Number
        y += 48
        draw.text((text_x, y), "DOCUMENT NO. / IDENTIFIANT", fill=(120, 135, 155))
        draw.text((text_x, y + 16), doc_number, fill=(15, 25, 45))
        
        # Date of Birth
        y += 48
        draw.text((text_x, y), "DATE OF BIRTH / NÉ(E) LE", fill=(120, 135, 155))
        
        if is_tampered_date:
            # Simulate digital text inpainting / splicing:
            # Different font/weight, unnatural white patch behind it, and sharp compression border
            draw.rectangle([text_x - 2, y + 15, text_x + 155, y + 36], fill=(255, 255, 255))
            draw.text((text_x, y + 16), "1985-04-12 [SPLICED]", fill=(5, 5, 5))
            # Border discontinuity
            draw.rectangle([text_x - 2, y + 15, text_x + 155, y + 36], outline=(210, 210, 210), width=1)
        else:
            draw.text((text_x, y + 16), dob, fill=(15, 25, 45))
            
        # Expiry & Type
        y += 48
        draw.text((text_x, y), "EXPIRY DATE", fill=(120, 135, 155))
        draw.text((text_x + 150, y), "CATEGORY", fill=(120, 135, 155))
        draw.text((text_x, y + 16), expiry, fill=(15, 25, 45))
        draw.text((text_x + 150, y + 16), doc_type, fill=(15, 25, 45))
        
        # Microprint Security Strip
        microprint_y = 300
        draw.line([(0, microprint_y), (w, microprint_y)], fill=(190, 205, 225), width=1)
        draw.text((10, microprint_y + 2), "TRUSTX•AI•SYNTHETIC•SPECIMEN•VERIFIABLE•CREDENTIAL•NO•PII•ACADEMIC•BENCHMARK•"*2, fill=(160, 175, 195))
        draw.line([(0, microprint_y + 14), (w, microprint_y + 14)], fill=(190, 205, 225), width=1)
        
        # MRZ (Machine Readable Zone)
        mrz_bg = (235, 240, 247)
        draw.rectangle([0, 325, w, h], fill=mrz_bg)
        
        clean_num = doc_number.replace("-", "").ljust(15, "<")
        clean_name = name.replace(" ", "<<").upper().ljust(28, "<")
        clean_dob = dob.replace("-", "")[2:]
        mrz_line1 = f"I<LUM{clean_num}<<<<<<<<<<<<<<<"[:44]
        mrz_line2 = f"{clean_dob}9M3001014LUM<{clean_name}"[:44]
        
        draw.text((25, 335), mrz_line1, fill=(25, 35, 55))
        draw.text((25, 362), mrz_line2, fill=(25, 35, 55))
        
        return card

    def generate_authentic_selfie(self, avatar_img: Image.Image) -> Image.Image:
        """Create a high-quality authentic live selfie based on avatar."""
        w, h = 400, 480
        selfie = Image.new("RGB", (w, h), color=(220, 228, 238))
        
        # Natural background variation (subtle room lighting gradient)
        draw = ImageDraw.Draw(selfie)
        for y in range(h):
            shade = int(220 + 20 * (y / h))
            draw.line([(0, y), (w, y)], fill=(shade, shade + 5, shade + 12))
            
        # Paste scaled avatar
        scaled_avatar = avatar_img.resize((320, 384), Image.Resampling.LANCZOS)
        selfie.paste(scaled_avatar, (40, 50))
        
        # Apply subtle natural camera blur and natural sensor grain
        selfie = selfie.filter(ImageFilter.SMOOTH_MORE)
        
        # Subtle realistic camera noise
        arr = np.array(selfie, dtype=np.int16)
        noise = np.random.normal(0, 3.5, arr.shape)
        arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
        
        return Image.fromarray(arr)

    def generate_screen_replay_spoof(self, authentic_selfie: Image.Image) -> Image.Image:
        """
        Simulate presentation attack: selfie displayed on an iPad/LCD screen
        with moiré interference pattern, screen bezel reflection, and glare.
        """
        arr = np.array(authentic_selfie, dtype=np.float32)
        h, w, c = arr.shape
        
        # Inject sinusoidal 2D moiré frequency grid
        y, x = np.ogrid[:h, :w]
        grid_freq = 0.42
        moire = 38.0 * np.sin(x * grid_freq + y * 0.15) * np.cos(y * grid_freq - x * 0.1)
        
        for ch in range(c):
            arr[:, :, ch] += moire
            
        # Inject specular reflection glare oval (top right)
        cy, cx = int(h * 0.28), int(w * 0.72)
        glare_dist = np.sqrt(((x - cx) / (w * 0.22))**2 + ((y - cy) / (h * 0.18))**2)
        glare_intensity = np.clip(1.0 - glare_dist, 0.0, 1.0)**2 * 140.0
        
        # Screens have high blue component
        arr[:, :, 0] += glare_intensity * 0.8
        arr[:, :, 1] += glare_intensity * 0.95
        arr[:, :, 2] += glare_intensity * 1.35
        
        arr = np.clip(arr, 0, 255).astype(np.uint8)
        return Image.fromarray(arr)

    def generate_deepfake_face_swap(self, authentic_selfie: Image.Image) -> Image.Image:
        """
        Simulate deepfake face-swap with boundary smoothing and GAN color artifacts.
        """
        img = authentic_selfie.copy()
        w, h = img.size
        
        # Apply localized heavy Gaussian blur along facial boundary ellipse
        blurred = img.filter(ImageFilter.GaussianBlur(radius=14))
        
        # Create elliptical alpha mask for blending
        mask = Image.new("L", (w, h), 0)
        mask_draw = ImageDraw.Draw(mask)
        mask_draw.ellipse([int(w * 0.15), int(h * 0.12), int(w * 0.85), int(h * 0.82)], fill=210)
        mask = mask.filter(ImageFilter.GaussianBlur(radius=12))
        
        # Blend blurred border
        result = Image.composite(blurred, img, mask)
        return result

    def generate_preset_scenarios(self) -> List[SyntheticPersona]:
        """
        Generate four standardized, reproducible academic benchmark scenarios
        spanning clean authentication, document tampering, presentation attacks,
        and synthetic identity rings.
        """
        os.makedirs(self.output_dir, exist_ok=True)
        personas = []

        # ==========================================
        # Scenario 1: Authentic Applicant (Low Risk)
        # ==========================================
        av1 = self._draw_synthetic_avatar(
            bg_color=(235, 240, 248),
            skin_tone=(235, 195, 170),
            hair_color=(60, 40, 20),
            glasses=False
        )
        card1 = self.generate_synthetic_id_card(
            name="Elena Vance",
            doc_type="National ID",
            doc_number="LUM-9281740-A",
            dob="1994-08-14",
            expiry="2030-08-14",
            avatar_img=av1,
            is_tampered_date=False,
            is_tampered_photo=False
        )
        selfie1 = self.generate_authentic_selfie(av1)
        
        card1_path = os.path.join(self.output_dir, "elena_vance_id.jpg")
        selfie1_path = os.path.join(self.output_dir, "elena_vance_selfie.jpg")
        card1.save(card1_path, "JPEG", quality=95)
        selfie1.save(selfie1_path, "JPEG", quality=95)

        personas.append(SyntheticPersona(
            persona_id="persona-1-authentic",
            name="Elena Vance",
            doc_type="National ID",
            scenario_title="Authentic Citizen Identity (Low Risk Baseline)",
            scenario_description="Legitimate applicant with genuine physical credential, natural biometric selfie, residential IP, and human keystroke cadence.",
            intended_risk_tier=RiskTier.LOW_RISK_FAST_TRACK,
            expected_findings=[
                "Uniform ELA compression error distribution across credential surface",
                "Natural continuous radial frequency distribution in 2D FFT spectrum",
                "Standard residential ISP telemetry and human typing jitter"
            ],
            doc_image_file="elena_vance_id.jpg",
            selfie_image_file="elena_vance_selfie.jpg",
            ip_address="142.250.190.46",
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            simulated_keystroke_jitter=64.5,
            is_pasted=False
        ))

        # ==========================================
        # Scenario 2: Spliced Document Date Tampering (Moderate Risk)
        # ==========================================
        av2 = self._draw_synthetic_avatar(
            bg_color=(230, 235, 245),
            skin_tone=(215, 175, 150),
            hair_color=(30, 25, 20),
            glasses=True
        )
        card2 = self.generate_synthetic_id_card(
            name="Marcus Thorne",
            doc_type="Driver License",
            doc_number="LUM-5519203-B",
            dob="1998-11-20",
            expiry="2029-05-10",
            avatar_img=av2,
            is_tampered_date=True,
            is_tampered_photo=False
        )
        selfie2 = self.generate_authentic_selfie(av2)

        card2_path = os.path.join(self.output_dir, "marcus_thorne_id.jpg")
        selfie2_path = os.path.join(self.output_dir, "marcus_thorne_selfie.jpg")
        card2.save(card2_path, "JPEG", quality=95)
        selfie2.save(selfie2_path, "JPEG", quality=95)

        personas.append(SyntheticPersona(
            persona_id="persona-2-tampered-doc",
            name="Marcus Thorne",
            doc_type="Driver License",
            scenario_title="Document Splicing & Date Manipulation (Tamper Detection)",
            scenario_description="Applicant modified credential date of birth using digital editing software, producing localized compression error divergence.",
            intended_risk_tier=RiskTier.MODERATE_RISK_REVIEW,
            expected_findings=[
                "High localized compression variance detected in ELA around modified text",
                "Laplacian noise variance inconsistency across image blocks",
                "Clipboard paste event detected on credential field"
            ],
            doc_image_file="marcus_thorne_id.jpg",
            selfie_image_file="marcus_thorne_selfie.jpg",
            ip_address="73.189.44.12",
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
            simulated_keystroke_jitter=42.0,
            is_pasted=True
        ))

        # ==========================================
        # Scenario 3: Screen Replay Spoof (High Risk Flag)
        # ==========================================
        av3 = self._draw_synthetic_avatar(
            bg_color=(245, 240, 235),
            skin_tone=(240, 205, 185),
            hair_color=(15, 15, 15),
            glasses=False
        )
        card3 = self.generate_synthetic_id_card(
            name="Aria Chen",
            doc_type="Passport",
            doc_number="LUM-7734190-C",
            dob="1997-03-22",
            expiry="2032-01-15",
            avatar_img=av3,
            is_tampered_date=False,
            is_tampered_photo=False
        )
        auth_selfie3 = self.generate_authentic_selfie(av3)
        selfie3 = self.generate_screen_replay_spoof(auth_selfie3)

        card3_path = os.path.join(self.output_dir, "aria_chen_id.jpg")
        selfie3_path = os.path.join(self.output_dir, "aria_chen_selfie.jpg")
        card3.save(card3_path, "JPEG", quality=95)
        selfie3.save(selfie3_path, "JPEG", quality=95)

        personas.append(SyntheticPersona(
            persona_id="persona-3-screen-replay",
            name="Aria Chen",
            doc_type="Passport",
            scenario_title="Biometric Screen Replay Spoofing (Presentation Attack)",
            scenario_description="Attacker displays a high-resolution smartphone/tablet photo replay instead of live human presence; routed through Tor exit proxy.",
            intended_risk_tier=RiskTier.HIGH_RISK_FLAG,
            expected_findings=[
                "Abnormal periodic spectral peak in 2D FFT characteristic of screen pixel moiré",
                "Unnatural specular reflection & glare clipping",
                "IP address matches known Tor exit node / anonymous VPN range"
            ],
            doc_image_file="aria_chen_id.jpg",
            selfie_image_file="aria_chen_selfie.jpg",
            ip_address="185.220.101.5",
            user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
            simulated_keystroke_jitter=18.2,
            is_pasted=False
        ))

        # ==========================================
        # Scenario 4: Deepfake Synthetic Fraud Ring (Critical Anomaly)
        # ==========================================
        av4_primary = self._draw_synthetic_avatar(
            bg_color=(235, 235, 235),
            skin_tone=(195, 145, 110),
            hair_color=(20, 20, 20),
            glasses=False
        )
        av4_sub = self._draw_synthetic_avatar(
            bg_color=(235, 235, 235),
            skin_tone=(220, 180, 150),
            hair_color=(50, 30, 20),
            glasses=True
        )
        # Reuse Elena Vance's document number to trigger synthetic identity graph flag!
        card4 = self.generate_synthetic_id_card(
            name="Vikram Malhotra",
            doc_type="National ID",
            doc_number="LUM-9281740-A",
            dob="1991-06-30",
            expiry="2028-12-31",
            avatar_img=av4_primary,
            is_tampered_date=False,
            is_tampered_photo=True,
            substitute_avatar=av4_sub
        )
        auth_selfie4 = self.generate_authentic_selfie(av4_primary)
        selfie4 = self.generate_deepfake_face_swap(auth_selfie4)

        card4_path = os.path.join(self.output_dir, "vikram_malhotra_id.jpg")
        selfie4_path = os.path.join(self.output_dir, "vikram_malhotra_selfie.jpg")
        card4.save(card4_path, "JPEG", quality=95)
        selfie4.save(selfie4_path, "JPEG", quality=95)

        personas.append(SyntheticPersona(
            persona_id="persona-4-synthetic-fraud",
            name="Vikram Malhotra",
            doc_type="National ID",
            scenario_title="Deepfake Face-Swap & Synthetic Identity Fraud Ring",
            scenario_description="Organized fraud ring utilizing a recycled credential number across divergent personas with deepfake boundary blending and headless automation.",
            intended_risk_tier=RiskTier.CRITICAL_ANOMALY,
            expected_findings=[
                "Duplicate credential ID previously submitted by different applicant (Synthetic Identity Ring)",
                "Anomalous facial boundary softening indicative of GAN face-swap edge blending",
                "Headless automated browser environment and sub-threshold keystroke variance"
            ],
            doc_image_file="vikram_malhotra_id.jpg",
            selfie_image_file="vikram_malhotra_selfie.jpg",
            ip_address="104.28.19.4",
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) HeadlessChrome/124.0.0.0",
            simulated_keystroke_jitter=2.1,
            is_pasted=True
        ))

        return personas

dataset_generator = SyntheticDatasetGenerator()

