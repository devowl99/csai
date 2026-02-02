# nlp/analyzer.py
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from config import NLP
# nlp/analyzer.py
from dataclasses import dataclass
from typing import Any, Dict, List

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
        ✅ Backward-compatible aggregate for older code/tests.
        """
        return {
            "sentiment": (self.sentiment or {}).get("aggregate", {}),
            "intent": {
                "top_labels": (self.intent or {}).get("top_labels", []),
                "num_sentences": (self.intent or {}).get("num_sentences", 0),
            },
        }

    def to_dict(self) -> Dict[str, Any]:
        sentiment_series = (self.sentiment or {}).get("series", [])
        return {
            "room_id": self.room_id,
            "participants": self.participants,
            "full_transcript": self.full_transcript,

            # ✅ 기존/신규 둘 다 유지
            "sentiment": self.sentiment,
            "intent": self.intent,

            # ✅ 테스트(구스키마) 호환
            "chunks": sentiment_series,

            # ✅ 기존 코드 호환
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


def split_into_sentences(text: str) -> List[str]:
    """
    KR/EN 섞인 텍스트에서 가볍게 문장 분리.
    - lookbehind 제거(파이썬 re 제약 회피)
    """
    text = normalize_whitespace(text)
    if not text:
        return []

    # 줄바꿈을 문장 경계로도 취급
    text = re.sub(r"\n+", "\n", text)

    # 문장 종결 후보:
    # 1) . ? !
    # 2) (다/요/죠) + (옵션: 공백/구두점) 형태를 대략 지원
    # 구분자를 캡처해서 split → (본문, 구분자) 페어로 재조립
    parts = re.split(r"([\.!\?]+(?:\s+|\n+|$)|[다요죠](?:\s*[\.!\?])?(?:\s+|\n+|$))", text)

    sents: List[str] = []
    buf = ""

    for i, p in enumerate(parts):
        if not p:
            continue
        if i % 2 == 0:
            # 본문
            buf = p
        else:
            # 구분자(종결부)
            sent = (buf + p).strip()
            if sent:
                sents.append(sent)
            buf = ""

    tail = buf.strip()
    if tail:
        sents.append(tail)

    return sents



def chunk_text_by_tokens(
    text: str,
    tokenizer,
    max_tokens: int = 256,
    overlap: int = 32,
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
            # config의 키가 str일 수도 있어서 int로 보정
            out: Dict[int, str] = {}
            for k, v in id2label.items():
                try:
                    out[int(k)] = str(v)
                except Exception:
                    continue
            if out:
                return out
        # fallback: 숫자 라벨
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
      - Sentiment: chunk별 3클래스 확률 시계열 반환 (그래프)
      - Intent: 문장(또는 몇 문장 스팬) 단위로 label만 반환
    """

    def __init__(
        self,
        intent_repo: str,
        sentiment_repo: str,
        intent_label_map: Dict[str, str],          # "0"->"업무 태도 – 창의성" ...
        sentiment_label_order: Optional[List[str]] = None,  # ["positive","neutral","negative"] 등
        device: Optional[str] = None,
        # sentiment chunking
        sent_max_tokens: int = 256,
        sent_overlap: int = 32,
        # intent sentence filtering
        intent_min_chars: int = 8,
        intent_score_threshold: float = 0.55,
        intent_merge_adjacent: bool = True,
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
        # sentiment label order: 모델 id2label을 기반으로 기본 순서 결정
        if sentiment_label_order is None:
            # model.config.id2label 기준 (0..n-1) 순서
            id2label = self.sentiment._get_id2label()
            sentiment_label_order = [id2label[i] for i in sorted(id2label.keys())]
        self.sentiment_label_order = sentiment_label_order

        self.sent_max_tokens = sent_max_tokens
        self.sent_overlap = sent_overlap

        self.intent_min_chars = intent_min_chars
        self.intent_score_threshold = intent_score_threshold
        self.intent_merge_adjacent = intent_merge_adjacent

    # -----------------------------
    # Sentiment: chunk time-series
    # -----------------------------
    def analyze_sentiment_series(self, full_text: str) -> Dict[str, Any]:
        chunks = chunk_text_by_tokens(
            full_text,
            tokenizer=self.sentiment.tokenizer,
            max_tokens=self.sent_max_tokens,
            overlap=self.sent_overlap,
        )

        series: List[Dict[str, Any]] = []
        sum_prob: Dict[str, float] = {lab: 0.0 for lab in self.sentiment_label_order}

        for idx, ch in enumerate(chunks):
            proba = self.sentiment.predict_proba(ch)

            # label 누락 대비: 없는 라벨은 0으로
            ordered = {lab: float(proba.get(lab, 0.0)) for lab in self.sentiment_label_order}
            for lab in self.sentiment_label_order:
                sum_prob[lab] += ordered[lab]

            top_label = max(ordered.items(), key=lambda x: x[1])[0] if ordered else "unknown"
            series.append(
                {
                    "chunk_index": idx,
                    "text": ch,
                    "proba": ordered,      # ✅ 그래프에 바로 쓰기 좋게 dict
                    "top1": top_label,
                }
            )

        n = max(1, len(chunks))
        mean_prob = {lab: sum_prob[lab] / n for lab in self.sentiment_label_order}
        final_label = max(mean_prob.items(), key=lambda x: x[1])[0] if mean_prob else "unknown"

        return {
            "labels": self.sentiment_label_order,   # ✅ 프론트 plotting 고정 축
            "series": series,                       # ✅ 청크별 확률 시계열
            "aggregate": {
                "final_label": final_label,
                "mean_proba": mean_prob,
                "num_chunks": len(chunks),
            },
        }

    # -----------------------------
    # Intent: sentence/span labeling
    # -----------------------------
    def analyze_intent_spans(self, full_text: str) -> Dict[str, Any]:
        sents = split_into_sentences(full_text)

        raw: List[Dict[str, Any]] = []
        for i, s in enumerate(sents):
            s_norm = s.strip()
            if len(s_norm) < self.intent_min_chars:
                continue

            label, score, _ = self.intent.top1(s_norm)
            if score < self.intent_score_threshold:
                continue
            display = NLP.INTENT_DISPLAY_MAP.get(label, label)

            raw.append(
                {
                    "sent_index": i,
                    "text": s_norm,
                    "label": label,
                    "display_label": display,
                    "score": float(score),
                }
            )

        if not self.intent_merge_adjacent:
            return {"sentences": raw, "spans": _to_spans_no_merge(raw), "num_sentences": len(sents)}

        spans = _merge_adjacent_same_label(raw)
        # 상위 라벨 요약(빈도/평균score)
        label_stats: Dict[str, Dict[str, float]] = {}
        for sp in spans:
            lab = sp["label"]
            label_stats.setdefault(lab, {"count": 0.0, "score_sum": 0.0})
            label_stats[lab]["count"] += 1.0
            label_stats[lab]["score_sum"] += float(sp["score"])

        top_labels = []
        for lab, st in label_stats.items():
            top_labels.append(
                {
                    "label": lab,
                    "count": int(st["count"]),
                    "avg_score": float(st["score_sum"] / max(1.0, st["count"])),
                }
            )
        top_labels.sort(key=lambda x: (x["count"], x["avg_score"]), reverse=True)

        return {
            "num_sentences": len(sents),
            "sentences": raw,    # 필터 통과한 문장별 라벨
            "spans": spans,      # ✅ 프론트에서 하이라이트/요약하기 좋은 단위
            "top_labels": top_labels[:10],
            "params": {
                "min_chars": self.intent_min_chars,
                "score_threshold": self.intent_score_threshold,
                "merge_adjacent": self.intent_merge_adjacent,
            },
        }

    # -----------------------------
    # Combined
    # -----------------------------
    def analyze_text(self, room_id: str, participants: List[str], full_text: str) -> AnalysisResult:
        full_text = normalize_whitespace(full_text)
        sentiment = self.analyze_sentiment_series(full_text)
        intent = self.analyze_intent_spans(full_text)

        return AnalysisResult(
            room_id=room_id,
            participants=participants,
            full_transcript=full_text,
            sentiment=sentiment,
            intent=intent,
        )


# -----------------------------
# Helpers for intent spans
# -----------------------------
def _merge_adjacent_same_label(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    items: [{"sent_index", "text", "label", "score"} ...]
    인접한 sent_index가 연속이고 label이 같으면 하나의 span으로 합침.
    score는 평균으로 반환.
    """
    if not items:
        return []

    items = sorted(items, key=lambda x: x["sent_index"])
    spans = []

    cur = {
        "start_sent": items[0]["sent_index"],
        "end_sent": items[0]["sent_index"],
        "label": items[0]["label"],
        "display_label": items[0]["display_label"],  # ✅ 추가
        "score_sum": float(items[0]["score"]),
        "count": 1,
        "texts": [items[0]["text"]],
    }

    for it in items[1:]:
        if (
            it["sent_index"] == cur["end_sent"] + 1
            and it["label"] == cur["label"]
        ):
            cur["end_sent"] = it["sent_index"]
            cur["score_sum"] += float(it["score"])
            cur["count"] += 1
            cur["texts"].append(it["text"])
        else:
            spans.append({
                "start_sent": cur["start_sent"],
                "end_sent": cur["end_sent"],
                "label": cur["label"],
                "display_label": cur["display_label"],  # ✅ 유지
                "score": cur["score_sum"] / max(1, cur["count"]),
                "text": " ".join(cur["texts"]),
            })

            cur = {
                "start_sent": it["sent_index"],
                "end_sent": it["sent_index"],
                "label": it["label"],
                "display_label": it["display_label"],  # ✅ 다시 세팅
                "score_sum": float(it["score"]),
                "count": 1,
                "texts": [it["text"]],
            }

    spans.append({
        "start_sent": cur["start_sent"],
        "end_sent": cur["end_sent"],
        "label": cur["label"],
        "display_label": cur["display_label"],  # ✅ 마지막도 포함
        "score": cur["score_sum"] / max(1, cur["count"]),
        "text": " ".join(cur["texts"]),
    })

    return spans


def _to_spans_no_merge(items):
    return [
        {
            "start_sent": it["sent_index"],
            "end_sent": it["sent_index"],
            "label": it["label"],
            "display_label": it["display_label"],  # ✅ 여기
            "score": it["score"],
            "text": it["text"],
        }
        for it in sorted(items, key=lambda x: x["sent_index"])
    ]
