-- 2단계: FDE 업무 분석 (As-Is 업무 프로세스 · AX 유스케이스 · 요구사항)
CREATE TABLE fde_business_process (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    step_order INT NOT NULL DEFAULT 1,
    name VARCHAR(200) NOT NULL,
    owner_role VARCHAR(120),
    current_system VARCHAR(200),
    avg_duration VARCHAR(100),
    pain_points TEXT,
    data_sources VARCHAR(300),
    source_meeting_id BIGINT REFERENCES fde_meeting(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_process_engagement_order ON fde_business_process (engagement_id, step_order);

CREATE TABLE fde_use_case (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    title VARCHAR(250) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'AGENT',
    description TEXT,
    target_process VARCHAR(200),
    expected_effect TEXT,
    business_value_score INT NOT NULL DEFAULT 3,
    feasibility_score INT NOT NULL DEFAULT 3,
    data_readiness VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    regulatory_risk VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    priority_tier VARCHAR(30) NOT NULL DEFAULT 'QUICK_WIN',
    selected_for_arch BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_use_case_engagement ON fde_use_case (engagement_id);

CREATE TABLE fde_requirement (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    use_case_id BIGINT REFERENCES fde_use_case(id) ON DELETE SET NULL,
    req_code VARCHAR(40) NOT NULL,
    req_type VARCHAR(30) NOT NULL DEFAULT 'FUNCTIONAL',
    title VARCHAR(250) NOT NULL,
    description TEXT,
    acceptance_criteria TEXT,
    priority VARCHAR(20) NOT NULL DEFAULT 'MUST',
    source_trace VARCHAR(250),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_requirement_engagement ON fde_requirement (engagement_id, req_type);
