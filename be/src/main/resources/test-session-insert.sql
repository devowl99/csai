-- 테스트용 세션 생성 SQL
-- 사용 전에 users 테이블에 사용자가 있는지 확인하고, host_id를 실제 사용자 ID로 변경하세요.

-- 예시: user_id가 1인 사용자를 호스트로 하는 세션 생성
INSERT INTO sessions (group_id, host_id, title, session_status, start_time, end_time)
VALUES (NULL, 1, '테스트 세션 1', 'READY', NULL, NULL);

-- 세션 ID를 1로 지정하려면 (주의: AUTO_INCREMENT가 꺼져있어야 함)
-- 또는 생성된 세션 ID를 확인한 후 사용하세요.

-- 생성된 세션 확인
SELECT * FROM sessions ORDER BY session_id DESC LIMIT 1;
