-- 3단계: Agentic 아키텍처 상세설계 · 불변 버전관리 · Q&A 이력 · ADR · 레퍼런스 패턴
CREATE TABLE fde_arch_revision (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    version_no INT NOT NULL,
    parent_revision_id BIGINT REFERENCES fde_arch_revision(id) ON DELETE SET NULL,
    title VARCHAR(250) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    trigger_type VARCHAR(40) NOT NULL DEFAULT 'INITIAL',
    user_prompt TEXT,
    focus_option VARCHAR(40) NOT NULL DEFAULT 'AUTO',
    recommended_option VARCHAR(60),
    change_summary TEXT,
    executive_summary TEXT,
    option_matrix_json TEXT,
    detailed_design_md TEXT,
    mermaid_diagrams_json TEXT,
    finops_json TEXT,
    critic_report_json TEXT,
    compliance_json TEXT,
    agent_trace_json TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT uk_fde_arch_rev_engagement_ver UNIQUE (engagement_id, version_no)
);

CREATE INDEX idx_fde_arch_rev_engagement ON fde_arch_revision (engagement_id, version_no DESC);

CREATE TABLE fde_arch_qa_log (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    revision_id BIGINT NOT NULL REFERENCES fde_arch_revision(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    impact_summary TEXT,
    promoted_to_revision_id BIGINT REFERENCES fde_arch_revision(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_arch_qa_revision ON fde_arch_qa_log (revision_id, created_at DESC);

CREATE TABLE fde_arch_adr (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    revision_id BIGINT REFERENCES fde_arch_revision(id) ON DELETE SET NULL,
    adr_code VARCHAR(30) NOT NULL,
    title VARCHAR(250) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACCEPTED',
    context TEXT,
    options_considered TEXT,
    decision TEXT,
    consequences TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_arch_adr_engagement ON fde_arch_adr (engagement_id, created_at DESC);

CREATE TABLE fde_arch_pattern (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    stack_type VARCHAR(40) NOT NULL,
    category VARCHAR(60) NOT NULL,
    summary TEXT NOT NULL,
    components_json TEXT,
    pros_cons TEXT,
    mermaid_template TEXT,
    suitable_industries VARCHAR(200),
    source_revision_id BIGINT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_arch_pattern_stack ON fde_arch_pattern (stack_type, category);
