# ai_server.py
import os
import asyncio
import json
import re
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Optional, Literal

import httpx
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel

from llm.openai_client import (
    get_ai_client,
    NCS_data,
    QUESTION_SCHEMA, QUESTION_SYSTEM_PROMPT, QUESTION_USER_PROMPT,
    TOPIC_SCHEMA, TOPIC_SYSTEM_PROMPT, TOPIC_USER_PROMPT,
)

# -----------------------------
# App / utils
# -----------------------------
app = FastAPI()

JobStatus = Literal["queued", "running", "done", "failed"]

def _now_iso() -> str:
    return datetime.utcnow().isoformat(timespec="milliseconds") + "Z"

def _safe_json_text(s: str) -> str:
    s = s.strip()
    s = re.sub(r"^```json\s*", "", s)
    s = re.sub(r"^```\s*", "", s)
    s = re.sub(r"\s*```$", "", s)
    return s

# -----------------------------
# Internal Token
# -----------------------------
INTERNAL_TOKEN = os.getenv("INTERNAL_TOKEN", "test-internal-token")

def _check_internal_token(x_internal_token: Optional[str]) -> None:
    if not x_internal_token or x_internal_token != INTERNAL_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid X-Internal-Token")

# -----------------------------
# Request/Response models
# -----------------------------
class JobInfo(BaseModel):
    jobId: int
    highLevel: str
    midLevel: str
    lowLevel: str
    jobName: str
    competencies: list

class TopicsGenerateRequest(BaseModel):
    groupId: int
    topicCount: int = 50
    jobs: list[JobInfo]
    callbackUrl: str
    requestId: str

class QuestionsGenerateRequest(BaseModel):
    groupId: int
    questionCount: int = 50
    jobs: list[JobInfo]
    callbackUrl: str
    requestId: str

class GenerateAck(BaseModel):
    groupId: int
    requestId: str
    status: Literal["QUEUED"] = "QUEUED"
    jobId: str

class TopicsCallbackBody(BaseModel):
    groupId: int
    requestId: str
    status: Literal["SUCCESS", "FAIL"]
    topics: list[str]

class QuestionsCallbackBody(BaseModel):
    groupId: int
    requestId: str
    status: Literal["SUCCESS", "FAIL"]
    questions: list[str]

# -----------------------------
# Job registry (async)
# -----------------------------
@dataclass
class GenJob:
    job_id: str
    group_id: int
    request_id: str
    status: JobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[dict] = None
    error: Optional[str] = None

jobs_lock = asyncio.Lock()
jobs: dict[str, GenJob] = {}

# -----------------------------
# callback sender
# -----------------------------
async def post_callback(callback_url: str, payload: dict) -> None:
    timeout = httpx.Timeout(10.0, connect=5.0)
    headers = {"X-Internal-Token": INTERNAL_TOKEN}
    print(f"콜백 발송 시도: {callback_url}") # 로그 추가
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(callback_url, json=payload, headers=headers)
        print(f"콜백 응답 결과: {r.status_code}") # 로그 추가
        r.raise_for_status()

# -----------------------------
# prompt builder
# -----------------------------
def make_user_prompt(prompt: str, req: list[JobInfo]) -> str:
    print(f"[DEBUG] 현재 NCS_data 대분류 목록: {list(NCS_data.keys())}") # 이 로그를 추가하세요.
    req_dicts = [j.model_dump() for j in req]
    for i, job in enumerate(req_dicts):
        high = job["highLevel"].strip()
        mid  = job["midLevel"].strip()
        low  = job["lowLevel"].strip()
        name = job["jobName"].strip()

        # 3. 디버깅 로그: 정확한 문자열과 길이를 확인
        print(f"[DEBUG] 매칭 시도 ({i}): high=['{high}'](len={len(high)}), mid=['{mid}'], low=['{low}'], name=['{name}']")

        # 4. 안전한 계층적 조회
        # .get()을 사용하여 중간에 키가 없어도 바로 에러가 나지 않게 합니다.
        try:
            jobdo = NCS_data[high][mid][low][name]
        except KeyError as e:
            # 어느 단계에서 매칭이 실패했는지 상세히 로그 출력
            print(f"[ERROR] NCS_data 매칭 실패 단계: {repr(e)}")
            # 만약 데이터가 없으면 에러를 던져서 FAIL 콜백이 가도록 함
            raise KeyError(f"NCS 데이터 세부 항목을 찾을 수 없습니다: {high} > {mid} > {low} > {name}")
        
        req_dicts[i]["desc"] = []
        for key in jobdo.keys():
            if key in ["hard_skill", "soft_skill"]:
                req_dicts[i][key] = jobdo[key]
            else:
                if isinstance(jobdo[key], dict):
                    req_dicts[i]["desc"].append(jobdo[key].get("desc", ""))
    return prompt.format(jobdos=req_dicts)

# -----------------------------
# QUESTIONS: Spring -> AI
# -----------------------------
@app.post("/ai/questions/generate", response_model=GenerateAck)
async def generate_questions(
    req: QuestionsGenerateRequest,
    x_internal_token: Optional[str] = Header(default=None, alias="X-Internal-Token"),
):
    _check_internal_token(x_internal_token)

    job_id = str(uuid.uuid4())
    job = GenJob(
        job_id=job_id,
        group_id=req.groupId,
        request_id=req.requestId,
        status="queued",
        created_at=_now_iso(),
    )
    async with jobs_lock:
        jobs[job_id] = job

    asyncio.create_task(_run_questions_job(job_id, req))

    return GenerateAck(groupId=req.groupId, requestId=req.requestId, status="QUEUED", jobId=job_id)


async def _run_questions_job(job_id: str, req: QuestionsGenerateRequest):
    async with jobs_lock:
        jobs[job_id].status = "running"
        jobs[job_id].started_at = _now_iso()

    try:
        print(f"[DEBUG-Q] 질문/작업 시작 - job_id: {job_id}, requestId: {req.requestId}")
        client = get_ai_client()
        user_payload = make_user_prompt(QUESTION_USER_PROMPT, req.jobs)
        print(f"[DEBUG-Q] 질문/프롬프트 빌드 완료 (Payload 길이: {len(user_payload)})")

        print(f"[DEBUG-Q] 질문/OpenAI API 호출 시도 (모델: gpt-5-mini)...")
        resp = await asyncio.to_thread(
            lambda: client.responses.create(
                model="gpt-5-mini",
                input=[
                    {"role": "system", "content": QUESTION_SYSTEM_PROMPT},
                    {"role": "user", "content": user_payload},
                ],
                text={
                    "format": {
                        "type": "json_schema",
                        "name": "question_generator",
                        "strict": True,
                        "schema": QUESTION_SCHEMA,
                    }
                },
            )
        )
        print(f"[DEBUG-Q] 질문/OpenAI 응답 수신 성공")

        raw = _safe_json_text(resp.output_text).strip()
        decoder = json.JSONDecoder()
        json_data, _ = decoder.raw_decode(raw)

        questions = json_data["questions"][: req.questionCount]
        print(f"[DEBUG-Q] 추출된 질문 개수: {len(questions)}")

        callback_body = QuestionsCallbackBody(
            groupId=req.groupId,
            requestId=req.requestId,
            status="SUCCESS",
            questions=questions,
        ).model_dump()

        await post_callback(req.callbackUrl, callback_body)
        print(f"[DEBUG-Q] SUCCESS 콜백 전송 완료")

        async with jobs_lock:
            jobs[job_id].status = "done"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].result = {"questions": questions}

    except Exception as e:
        err = repr(e)
        print(f"[ERROR-Q] _run_questions_job 예외 발생: {err}")
        try:
            callback_body = QuestionsCallbackBody(
                groupId=req.groupId,
                requestId=req.requestId,
                status="FAIL",
                questions=[],
            ).model_dump()
            await post_callback(req.callbackUrl, callback_body)
        except Exception:
            pass

        async with jobs_lock:
            jobs[job_id].status = "failed"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].error = err

# -----------------------------
# TOPICS: Spring -> AI
# -----------------------------
@app.post("/ai/topics/generate", response_model=GenerateAck)
async def generate_topics(
    req: TopicsGenerateRequest,
    x_internal_token: Optional[str] = Header(default=None, alias="X-Internal-Token"),
):
    _check_internal_token(x_internal_token)

    job_id = str(uuid.uuid4())
    job = GenJob(
        job_id=job_id,
        group_id=req.groupId,
        request_id=req.requestId,
        status="queued",
        created_at=_now_iso(),
    )
    async with jobs_lock:
        jobs[job_id] = job

    asyncio.create_task(_run_topics_job(job_id, req))

    return GenerateAck(groupId=req.groupId, requestId=req.requestId, status="QUEUED", jobId=job_id)


async def _run_topics_job(job_id: str, req: TopicsGenerateRequest):
    async with jobs_lock:
        jobs[job_id].status = "running"
        jobs[job_id].started_at = _now_iso()

    try:
        # 로그 추가
        print(f"[DEBUG] 작업 시작 - job_id: {job_id}, requestId: {req.requestId}")
        client = get_ai_client()
        print(f"[DEBUG] AI 클라이언트 획득 완료")
        user_payload = make_user_prompt(TOPIC_USER_PROMPT, req.jobs)
        print(f"[DEBUG] 프롬프트 빌드 완료 (Payload 길이: {len(user_payload)})")
        
        print(f"[DEBUG] OpenAI API 호출 시도 (모델: gpt-5-mini)...")
        resp = await asyncio.to_thread(
            lambda: client.responses.create(
                model="gpt-5-mini",
                input=[
                    {"role": "system", "content": TOPIC_SYSTEM_PROMPT},
                    {"role": "user", "content": user_payload},
                ],
                text={
                    "format": {
                        "type": "json_schema",
                        "name": "topic_generator",
                        "strict": True,
                        "schema": TOPIC_SCHEMA,
                    }   
                },
            )
        )
        print(f"[DEBUG] OpenAI 응답 수신 성공")

        raw = _safe_json_text(resp.output_text).strip()
        print(f"[DEBUG] 추출된 텍스트 원본: {raw[:100]}...") # 앞부분 일부 출력
        
        decoder = json.JSONDecoder()
        json_data, _ = decoder.raw_decode(raw)
        print(f"[DEBUG] JSON 디코딩 완료")

        topics = json_data["topics"][: req.topicCount]
        print(f"[DEBUG] 추출된 주제 개수: {len(topics)}")

        callback_body = TopicsCallbackBody(
            groupId=req.groupId,
            requestId=req.requestId,
            status="SUCCESS",
            topics=topics,
        ).model_dump()

        await post_callback(req.callbackUrl, callback_body)
        print(f"[DEBUG] SUCCESS 콜백 전송 완료")

        async with jobs_lock:
            jobs[job_id].status = "done"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].result = {"topics": topics}

    except Exception as e:
        err = repr(e)
        print(f"[ERROR] _run_topics_job 중 예외 발생: {err}")
        try:
            callback_body = TopicsCallbackBody(
                groupId=req.groupId,
                requestId=req.requestId,
                status="FAIL",
                topics=[],
            ).model_dump()
            await post_callback(req.callbackUrl, callback_body)
        except Exception:
            print(f"[ERROR] FAIL 콜백 전송 중 추가 에러: {repr(cb_e)}")
            pass

        async with jobs_lock:
            jobs[job_id].status = "failed"
            jobs[job_id].finished_at = _now_iso()
            jobs[job_id].error = err
