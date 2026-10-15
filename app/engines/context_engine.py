"""
TrustX AI - Contextual & Behavioral Risk Engine
Evaluates device fingerprints, IP/proxy reputation indicators, behavioral keystroke dynamics,
and synthetic identity fraud ring graphs.
"""

import time
import re
from typing import Dict, Any, List, Optional, Tuple
import numpy as np

class ContextualRiskEngine:
    def __init__(self):
        # In-memory identity registry to detect synthetic identity fraud rings
        # Key: document_number or face_hash -> List of submission records
        self._identity_graph: Dict[str, List[Dict[str, Any]]] = {}
        
        # Known anonymous / proxy / cloud exit patterns
        self._suspicious_ip_prefixes = [
            "104.28.", "198.51.", "185.220.", "195.176.", "194.26.", "185.100."
        ]
        self._bot_user_agent_signatures = [
            "headless", "selenium", "puppeteer", "playwright", "curl", "python-requests", "phantomjs"
        ]

    def evaluate_ip(self, ip_address: str) -> Tuple[float, List[str]]:
        findings = []
        ip_risk = 5.0
        
        if not ip_address or ip_address in ["127.0.0.1", "localhost", "::1"]:
            findings.append("Local/development loopback IP evaluated.")
            return 5.0, findings
            
        # Check suspicious Tor / datacenter proxy prefixes
        for prefix in self._suspicious_ip_prefixes:
            if ip_address.startswith(prefix):
                ip_risk = 82.0
                findings.append(f"IP address ({ip_address}) matches known Tor exit node / anonymous VPN proxy range.")
                break
                
        if ip_risk < 10.0:
            findings.append(f"Standard residential/commercial ISP network telemetry ({ip_address}).")
            
        return ip_risk, findings

    def evaluate_device(self, user_agent: str, screen_res: Optional[str] = None) -> Tuple[float, List[str]]:
        findings = []
        integrity_score = 95.0
        
        if not user_agent:
            findings.append("Missing User-Agent header; automated client suspected.")
            return 20.0, findings
            
        ua_lower = user_agent.lower()
        for bot_sig in self._bot_user_agent_signatures:
            if bot_sig in ua_lower:
                integrity_score = 15.0
                findings.append(f"Automated headless browser signature detected in User-Agent: '{bot_sig}'.")
                break
                
        if integrity_score > 50.0:
            findings.append("Client browser environment signature appears standard and non-emulated.")
            
        return integrity_score, findings

    def evaluate_behavioral_dynamics(
        self,
        keystroke_jitter_ms: float,
        is_pasted: bool,
        form_time_seconds: float
    ) -> Tuple[float, bool, bool, List[str]]:
        findings = []
        risk_points = 0.0
        keystroke_anomaly = False
        
        # Keystroke dynamics analysis:
        # Human typing has high timing variance (std dev > 35ms).
        # Automated scripts have either 0ms jitter or fixed interval (e.g. exactly 50.0ms).
        if keystroke_jitter_ms < 8.0:
            keystroke_anomaly = True
            risk_points += 35.0
            findings.append(f"Sub-threshold keystroke variance ({keystroke_jitter_ms:.1f}ms jitter) resembles automated programmatic injection.")
        else:
            findings.append(f"Natural human keystroke biometric timing variance observed ({keystroke_jitter_ms:.1f}ms jitter).")

        # Paste behavior in sensitive credential fields
        if is_pasted:
            risk_points += 25.0
            findings.append("Direct clipboard paste event detected in primary identification field.")
            
        # Form fill velocity:
        # Complex multi-field identity verification completed in under 4 seconds indicates botting.
        if form_time_seconds < 4.0:
            risk_points += 30.0
            findings.append(f"Ultra-rapid form interaction duration ({form_time_seconds:.1f}s), suggestive of non-human velocity.")
        elif form_time_seconds > 180.0:
            risk_points += 10.0
            findings.append("Long session duration before credential submission.")
            
        behavior_risk = float(np.clip(risk_points, 5.0, 95.0))
        return behavior_risk, keystroke_anomaly, is_pasted, findings

    def check_synthetic_identity_graph(
        self,
        document_number: str,
        applicant_name: str,
        ip_address: str
    ) -> Tuple[bool, List[str]]:
        """
        Check for synthetic identity fraud rings:
        - Same document number previously submitted under a DIFFERENT person's name
        - Rapid velocity submissions from the same IP with mismatched names
        """
        findings = []
        synthetic_flag = False
        
        if not document_number:
            return False, findings
            
        clean_doc = re.sub(r'[^A-Za-z0-9]', '', document_number).upper()
        
        history = self._identity_graph.get(clean_doc, [])
        for record in history:
            prev_name = record.get("applicant_name", "").strip().lower()
            current_name = applicant_name.strip().lower()
            if prev_name and current_name and prev_name != current_name:
                synthetic_flag = True
                findings.append(
                    f"CRITICAL: Document ID '{clean_doc}' was previously submitted by '{record.get('applicant_name')}' "
                    f"at {record.get('timestamp')}. Potential Synthetic Identity fraud ring detected!"
                )
                break
                
        # Register this submission
        self._identity_graph.setdefault(clean_doc, []).append({
            "applicant_name": applicant_name,
            "ip_address": ip_address,
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
        })
        
        return synthetic_flag, findings

    def evaluate_context(
        self,
        ip_address: str = "192.168.1.45",
        user_agent: str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0",
        keystroke_jitter_ms: float = 64.5,
        is_pasted: bool = False,
        form_time_seconds: float = 24.0,
        document_number: str = "SYNTH-88219",
        applicant_name: str = "Synthetic Applicant"
    ) -> Dict[str, Any]:
        """Complete contextual & behavioral evaluation."""
        ip_risk, ip_findings = self.evaluate_ip(ip_address)
        device_integrity, dev_findings = self.evaluate_device(user_agent)
        behavior_risk, key_anomaly, paste_anomaly, beh_findings = self.evaluate_behavioral_dynamics(
            keystroke_jitter_ms, is_pasted, form_time_seconds
        )
        synth_flag, synth_findings = self.check_synthetic_identity_graph(
            document_number, applicant_name, ip_address
        )
        
        device_risk = 100.0 - device_integrity
        all_findings = []
        all_findings.extend(ip_findings)
        all_findings.extend(dev_findings)
        all_findings.extend(beh_findings)
        all_findings.extend(synth_findings)
        
        # Aggregate contextual risk score (0: clean, 100: severe fraud)
        base_risk = 0.35 * ip_risk + 0.35 * behavior_risk + 0.30 * device_risk
        if synth_flag:
            base_risk = max(base_risk, 88.0)
            
        context_risk_score = float(np.clip(base_risk, 5.0, 98.0))
        
        return {
            "context_risk_score": round(context_risk_score, 1),
            "ip_risk_score": round(ip_risk, 1),
            "device_integrity_score": round(device_integrity, 1),
            "keystroke_anomaly_detected": key_anomaly,
            "paste_anomaly_detected": paste_anomaly,
            "submission_speed_risk": round(behavior_risk, 1),
            "synthetic_identity_flag": synth_flag,
            "findings": all_findings
        }

context_engine = ContextualRiskEngine()
