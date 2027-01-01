-- 1단계: FDE Workbench 고객 과제(Engagement) 및 고객 Facing(이해관계자·미팅·액션 아이템)
CREATE TABLE fde_engagement (
    id BIGSERIAL PRIMARY KEY,
    client_name VARCHAR(150) NOT NULL,
    client_alias VARCHAR(150),
    industry VARCHAR(80) NOT NULL DEFAULT 'FINANCE',
    title VARCHAR(250) NOT NULL,
    objective TEXT,
    stage VARCHAR(40) NOT NULL DEFAULT 'DISCOVERY',
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    cloud_preference VARCHAR(60) NOT NULL DEFAULT 'UNDECIDED',
    network_policy VARCHAR(60) NOT NULL DEFAULT 'VPC_PRIVATE',
    anonymize_for_ai BOOLEAN NOT NULL DEFAULT TRUE,
    target_start_date DATE,
    target_end_date DATE,
    notes TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_engagement_status_updated ON fde_engagement (status, updated_at DESC);

CREATE TABLE fde_stakeholder (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    alias_name VARCHAR(120),
    department VARCHAR(120),
    role_title VARCHAR(120),
    influence_level VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    stance VARCHAR(20) NOT NULL DEFAULT 'NEUTRAL',
    key_concerns TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_stakeholder_engagement ON fde_stakeholder (engagement_id);

CREATE TABLE fde_meeting (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    title VARCHAR(250) NOT NULL,
    meeting_date TIMESTAMP NOT NULL,
    meeting_type VARCHAR(40) NOT NULL DEFAULT 'DISCOVERY',
    attendees VARCHAR(500),
    prep_brief_json TEXT,
    raw_notes TEXT,
    ai_summary TEXT,
    decisions_json TEXT,
    pain_points_json TEXT,
    requirement_candidates_json TEXT,
    analyzed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_meeting_engagement_date ON fde_meeting (engagement_id, meeting_date DESC);

CREATE TABLE fde_action_item (
    id BIGSERIAL PRIMARY KEY,
    engagement_id BIGINT NOT NULL REFERENCES fde_engagement(id) ON DELETE CASCADE,
    meeting_id BIGINT REFERENCES fde_meeting(id) ON DELETE SET NULL,
    title VARCHAR(300) NOT NULL,
    owner_type VARCHAR(20) NOT NULL DEFAULT 'FDE',
    owner_name VARCHAR(120),
    due_date DATE,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    notes TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_fde_action_engagement_status ON fde_action_item (engagement_id, status, due_date);
