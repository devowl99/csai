# nlp/analyzer.py
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification, AutoModelForSeq2SeqLM
from config import NLP

# -----------------------------
# Result container
# -----------------------------
@dataclass
class AnalysisResult:
    room_id: str
    participants: List[str]
    full_transcript: str
    sentiment: Dict[str, Any]
    intent: Dict[str, Any]

    @property
    def aggregate(self) -> Dict[str, Any]:
        """
        Backward-compatible aggregate for older code/tests.
        """
        return {
            "sentiment": (self.sentiment or {}).get("aggregate", {}),
            "intent": {
                "label": (self.intent or {}).get("label", "unknown"),
                "display_label": (self.intent or {}).get("display_label", "unknown"),
                "score": (self.intent or {}).get("score", 0.0),
            },
        }

    def to_dict(self) -> Dict[str, Any]:
        return {
            "room_id": self.room_id,
            "participants": self.participants,
            "full_transcript": self.full_transcript,
            "sentiment": self.sentiment,
            "intent": self.intent,

            # legacy/compat
            "chunks": (self.sentiment or {}).get("series", []),
            "aggregate": self.aggregate,
        }


# -----------------------------
# Utils
# -----------------------------
def _pick_device(device: Optional[str] = None) -> torch.device:
    if device:
        return torch.device(device)
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def _softmax(logits: torch.Tensor) -> torch.Tensor:
    return torch.softmax(logits, dim=-1)


def normalize_whitespace(s: str) -> str:
    s = (s or "").strip()
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s


def chunk_text_by_tokens(
    text: str,
    tokenizer,
    max_tokens: int = 32,
    overlap: int = 8,
) -> List[str]:
    """
    긴 텍스트를 tokenizer 기준 토큰 길이로 chunking.
    sentiment 시계열 확률(그래프) 뽑기 좋게 토큰 기반으로 안정적으로 자름.
    """
    text = normalize_whitespace(text)
    if not text:
        return []

    ids = tokenizer.encode(text, add_special_tokens=False)
    if len(ids) <= max_tokens:
        return [text]

    chunks: List[str] = []
    step = max(1, max_tokens - overlap)

    for start in range(0, len(ids), step):
        end = min(len(ids), start + max_tokens)
        piece_ids = ids[start:end]
        piece = tokenizer.decode(piece_ids, skip_special_tokens=True).strip()
        if piece:
            chunks.append(piece)
        if end >= len(ids):
            break

    return chunks

# -----------------------------
# HF Summarizer wrapper
# -----------------------------

@dataclass
class HFSummarizer:
    name: str
    tokenizer: Any
    model: Any
    device: torch.device
    max_input_length: int = 512
    max_new_tokens: int = 128
    num_beams: int = 1

    @classmethod
    def load(
        cls,
        repo_id: str,
        device: Optional[str] = None,
        max_input_length: int = 512,
        max_new_tokens: int = 128,
        num_beams: int = 1,
    ) -> "HFSummarizer":
        dev = _pick_device(device)
        tok = AutoTokenizer.from_pretrained(repo_id, use_fast=True)
        mdl = AutoModelForSeq2SeqLM.from_pretrained(repo_id)
        mdl.to(dev)
        mdl.eval()
        return cls(
            name=repo_id,
            tokenizer=tok,
            model=mdl,
            device=dev,
            max_input_length=max_input_length,
            max_new_tokens=max_new_tokens,
            num_beams=num_beams,
        )

    @torch.inference_mode()
    def summarize(self, text: str) -> str:
        text = (text or "").strip()
        if not text:
            return ""

        inputs = self.tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=self.max_input_length,
        )
        inputs = {k: v.to(self.device) for k, v in inputs.items()}

        out_ids = self.model.generate(
            **inputs,
            num_beams=self.num_beams,
            max_new_tokens=self.max_new_tokens,
        )
        return (self.tokenizer.decode(out_ids[0], skip_special_tokens=True) or "").strip()

# -----------------------------
# HF Classifier wrapper
# -----------------------------
@dataclass
class HFClassifier:
    name: str
    tokenizer: Any
    model: Any
    device: torch.device
    id2label_override: Optional[Dict[int, str]] = None

    @classmethod
    def load(
        cls,
        repo_id: str,
        device: Optional[str] = None,
        id2label_override: Optional[Dict[int, str]] = None,
    ) -> "HFClassifier":
        dev = _pick_device(device)
        tok = AutoTokenizer.from_pretrained(repo_id)
        mdl = AutoModelForSequenceClassification.from_pretrained(repo_id)
        mdl.to(dev)
        mdl.eval()
        return cls(
            name=repo_id,
            tokenizer=tok,
            model=mdl,
            device=dev,
            id2label_override=id2label_override,
        )

    def _get_id2label(self) -> Dict[int, str]:
        if self.id2label_override:
            return self.id2label_override
        cfg = getattr(self.model, "config", None)
        id2label = getattr(cfg, "id2label", None)
        if isinstance(id2label, dict) and len(id2label) > 0:
            out: Dict[int, str] = {}
            for k, v in id2label.items():
                try:
                    out[int(k)] = str(v)
                except Exception:
                    continue
            if out:
                return out
        num = int(getattr(self.model.config, "num_labels", 0) or 0)
        return {i: str(i) for i in range(num)}

    @torch.inference_mode()
    def predict_proba(self, text: str, max_length: int = 512) -> Dict[str, float]:
        text = (text or "").strip()
        if not text:
            return {}

        inputs = self.tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=max_length,
            padding=False,
        )
        inputs = {k: v.to(self.device) for k, v in inputs.items()}
        out = self.model(**inputs)
        probs = _softmax(out.logits).squeeze(0).detach().cpu()

        id2label = self._get_id2label()
        return {id2label[i]: float(probs[i].item()) for i in range(len(probs))}

    def top1(self, text: str) -> Tuple[str, float, Dict[str, float]]:
        proba = self.predict_proba(text)
        if not proba:
            return "unknown", 0.0, {}
        label, score = max(proba.items(), key=lambda x: x[1])
        return label, float(score), proba


# -----------------------------
# Analyzer
# -----------------------------
class Analyzer:
    """
    요구사항 반영:
      - Sentiment: chunk별 3클래스 확률 시계열 + [-1,1] scalar 시계열 제공
      - Intent: full_text 전체에 대해 top1 1회 추론만 수행
    """

    def __init__(
        self,
        intent_repo: str,
        sentiment_repo: str,
        intent_label_map: Dict[str, str],                 # "0"->"...", etc
        sentiment_label_order: Optional[List[str]] = None, # ["negative","neutral","positive"] 권장
        device: Optional[str] = None,
        # sentiment chunking
        sent_max_tokens: int = 32,
        sent_overlap: int = 8,
        # intent input filtering
        intent_min_chars: int = 4,
        intent_score_threshold: float = 0.0,              # full_text 1회 추론이므로 기본은 컷 없이(원하면 올려도 됨)

        summarization_repo: Optional[str] = None,
        sum_max_input_length: int = 512,
        sum_max_new_tokens: int = 128,
        sum_num_beams: int = 1,
    ):
        self.device = _pick_device(device)

        # intent label override: str키 -> int키
        intent_override: Dict[int, str] = {}
        for k, v in intent_label_map.items():
            try:
                intent_override[int(k)] = v
            except Exception:
                continue

        self.intent = HFClassifier.load(intent_repo, device=str(self.device), id2label_override=intent_override)

        # sentiment label override
        sent_override: dict[int, str] = {}
        for k, v in getattr(NLP, "SENTIMENT_ID2LABEL", {}).items():
            try:
                sent_override[int(k)] = v
            except Exception:
                pass

        self.sentiment = HFClassifier.load(
            sentiment_repo,
            device=str(self.device),
            id2label_override=sent_override if sent_override else None,
        )

        # sentiment label order
        if sentiment_label_order is None:
            id2label = self.sentiment._get_id2label()
            sentiment_label_order = [id2label[i] for i in sorted(id2label.keys())]
        self.sentiment_label_order = sentiment_label_order

        self.sent_max_tokens = sent_max_tokens
        self.sent_overlap = sent_overlap

        self.intent_min_chars = intent_min_chars
        self.intent_score_threshold = intent_score_threshold

        # ---- LABEL ALIAS ----
        self._NEG_KEY = "NEGATIVE"
        self._NEU_KEY = "NEUTRAL"
        self._POS_KEY = "POSITIVE"


        # ✅ summarizer 로드 (옵션)
        self.summarizer = None
        if summarization_repo:
            self.summarizer = HFSummarizer.load(
                summarization_repo,
                device=str(self.device),
                max_input_length=sum_max_input_length,
                max_new_tokens=sum_max_new_tokens,
                num_beams=sum_num_beams,
            )

    # -----------------------------
    # Sentiment: chunk time-series + scalar [-1,1]
    # -----------------------------
    def analyze_sentiment_series(self, full_text: str) -> Dict[str, Any]:
        chunks = chunk_text_by_tokens(
            full_text,
            tokenizer=self.sentiment.tokenizer,
            max_tokens=self.sent_max_tokens,
            overlap=self.sent_overlap,
        )

        series: List[Dict[str, Any]] = []
        scalar_series: List[float] = []

        sum_prob: Dict[str, float] = {lab: 0.0 for lab in self.sentiment_label_order}

        for idx, ch in enumerate(chunks):
            proba = self.sentiment.predict_proba(ch)

            # label 누락 대비: 없는 라벨은 0으로
            ordered = {lab: float(proba.get(lab, 0.0)) for lab in self.sentiment_label_order}
            for lab in self.sentiment_label_order:
                sum_prob[lab] += ordered[lab]

            # ✅ [-1,1] 스칼라: p_pos - p_neg  (expected value with [-1,0,+1])
            p_neg = float(ordered.get(self._NEG_KEY, 0.0))
            p_pos = float(ordered.get(self._POS_KEY, 0.0))
            scalar = float(p_pos - p_neg)
            scalar_series.append(scalar)

            top_label = max(ordered.items(), key=lambda x: x[1])[0] if ordered else "unknown"
            series.append(
                {
                    "chunk_index": idx,
                    "text": ch,
                    "proba": ordered,      # 디버깅/확장용
                    "top1": top_label,
                    "scalar": scalar,      # ✅ 핵심
                }
            )

        n = max(1, len(chunks))
        mean_prob = {lab: sum_prob[lab] / n for lab in self.sentiment_label_order}
        final_label = max(mean_prob.items(), key=lambda x: x[1])[0] if mean_prob else "unknown"

        return {
            "labels": self.sentiment_label_order,
            "series": series,
            "scalar_series": scalar_series,   # ✅ 콜백/그래프에 바로 사용
            "aggregate": {
                "final_label": final_label,
                "mean_proba": mean_prob,
                "num_chunks": len(chunks),
                "mean_scalar": float(sum(scalar_series) / max(1, len(scalar_series))) if scalar_series else 0.0,
            },
        }

    # -----------------------------
    # Intent: overall top1 (no sentence split)
    # -----------------------------
    def analyze_intent_overall(self, full_text: str) -> Dict[str, Any]:
        text = (full_text or "").strip()
        if len(text) < self.intent_min_chars:
            return {
                "label": "unknown",
                "display_label": "unknown",
                "score": 0.0,
                "intention_sentence": "",
            }

        label, score, _ = self.intent.top1(text)
        score = float(score)

        # 원하면 threshold 적용 가능
        if score < self.intent_score_threshold:
            return {
                "label": "unknown",
                "display_label": "unknown",
                "score": score,
                "intention_sentence": "",
            }

        display = NLP.INTENT_DISPLAY_MAP.get(label, label)

        return {
            "label": label,
            "display_label": display,
            "score": score,
        }

    # -----------------------------
    # Combined
    # -----------------------------
    def analyze_text(self, room_id: str, participants: List[str], full_text: str) -> AnalysisResult:
        full_text = normalize_whitespace(full_text)
        sentiment = self.analyze_sentiment_series(full_text)
        intent = self.analyze_intent_overall(full_text)

        return AnalysisResult(
            room_id=room_id,
            participants=participants,
            full_transcript=full_text,
            sentiment=sentiment,
            intent=intent,
        )
    
    def summarize_text(self, full_text: str) -> str:
        if self.summarizer is None:
            return ""
        return self.summarizer.summarize(full_text)
